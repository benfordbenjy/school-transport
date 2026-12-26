import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  Database,
  PaymentMethodRow,
  ReminderRuleRow,
  ReminderTrigger,
} from "@/types/database";
import { computeLedger, type LedgerPayment } from "@/lib/billing";
import { sendHashbackSms } from "@/lib/hashback";
import { resolvePlanAccess } from "@/lib/plan";
import {
  DEFAULT_REMINDER_TEMPLATES,
  buildPaymentInstructions,
  childPaymentCode,
  daysUntilDue,
  renderReminderTemplate,
  startOfNairobiDay,
  triggerForDays,
} from "@/lib/reminder-templates";

export interface ReminderRunDetail {
  childId: string;
  childName: string;
  trigger: ReminderTrigger | null;
  status: "sent" | "failed" | "skipped";
  reason?: string;
}

export interface ReminderRunResult {
  scanned: number;
  sent: number;
  skipped: number;
  failed: number;
  details: ReminderRunDetail[];
}

const MAX_SENDS_PER_RUN = 100;

export async function runReminders(
  client: SupabaseClient<Database>,
  operatorId?: string,
): Promise<ReminderRunResult> {
  const now = new Date();
  const todayStart = startOfNairobiDay(now).toISOString();

  let childrenQuery = client
    .from("children")
    .select("*")
    .not("next_due_date", "is", null);
  if (operatorId) childrenQuery = childrenQuery.eq("operator_id", operatorId);

  const { data: children, error: childrenError } = await childrenQuery;
  if (childrenError) throw new Error(childrenError.message);
  if (!children || children.length === 0) {
    return { scanned: 0, sent: 0, skipped: 0, failed: 0, details: [] };
  }

  const childIds = children.map((child) => child.id);
  const parentIds = [...new Set(children.map((child) => child.parent_id))];
  const operatorIds = [...new Set(children.map((child) => child.operator_id))];

  const [
    parentsResult,
    operatorsResult,
    methodsResult,
    rulesResult,
    paymentsResult,
    logsResult,
    plansResult,
  ] = await Promise.all([
    client.from("parents").select("*").in("id", parentIds),
    client.from("operators").select("*").in("id", operatorIds),
    client.from("payment_methods").select("*").in("operator_id", operatorIds),
    client.from("reminder_rules").select("*").in("operator_id", operatorIds),
    client
      .from("payments")
      .select("child_id, period, paid_kes")
      .in("child_id", childIds),
    client
      .from("sms_logs")
      .select("child_id, status")
      .eq("kind", "overdue_reminder")
      .gte("created_at", todayStart),
    client.from("subscription_plans").select("*"),
  ]);

  for (const outcome of [
    parentsResult,
    operatorsResult,
    methodsResult,
    rulesResult,
    paymentsResult,
    logsResult,
    plansResult,
  ]) {
    if (outcome.error) throw new Error(outcome.error.message);
  }

  const parentById = new Map(
    (parentsResult.data ?? []).map((row) => [row.id, row]),
  );
  const operatorById = new Map(
    (operatorsResult.data ?? []).map((row) => [row.id, row]),
  );
  const planById = new Map(
    (plansResult.data ?? []).map((plan) => [plan.id, plan]),
  );

  const methodsByOperator = new Map<string, PaymentMethodRow[]>();
  for (const method of methodsResult.data ?? []) {
    const list = methodsByOperator.get(method.operator_id) ?? [];
    list.push(method);
    methodsByOperator.set(method.operator_id, list);
  }

  const ruleByKey = new Map<string, ReminderRuleRow>(
    (rulesResult.data ?? []).map((rule) => [
      `${rule.operator_id}:${rule.trigger_type}`,
      rule,
    ]),
  );

  const paymentsByChild = new Map<string, LedgerPayment[]>();
  for (const payment of paymentsResult.data ?? []) {
    const list = paymentsByChild.get(payment.child_id) ?? [];
    list.push({ period: payment.period, paid_kes: payment.paid_kes });
    paymentsByChild.set(payment.child_id, list);
  }

  const remindedToday = new Set(
    (logsResult.data ?? [])
      .map((log) => log.child_id)
      .filter((id): id is string => Boolean(id)),
  );

  const alreadySentOrQueued = new Set<string>();
  if (operatorId) {
    const allLogsResult = await client
      .from("sms_logs")
      .select("child_id, status")
      .eq("operator_id", operatorId)
      .eq("kind", "overdue_reminder");
    if (allLogsResult.data) {
      for (const log of allLogsResult.data) {
      if (log.status === "queued" || log.status === "sent") {
        if (log.child_id) {
          alreadySentOrQueued.add(log.child_id);
        }
      }
      }
    }
  }

  const result: ReminderRunResult = {
    scanned: children.length,
    sent: 0,
    skipped: 0,
    failed: 0,
    details: [],
  };
  const quotaExhausted = new Set<string>();

  for (const child of children) {
    if (!child.next_due_date) {
      result.skipped++;
      continue;
    }

    const ledger = computeLedger({
      feeKes: child.monthly_fee_kes,
      nextDueDate: child.next_due_date,
      billingCycle: child.billing_cycle,
      enrolledAt: child.created_at,
      payments: paymentsByChild.get(child.id) ?? [],
      today: now,
    });
    if (ledger.balanceKes <= 0) {
      result.skipped++;
      continue;
    }

    const trigger = triggerForDays(daysUntilDue(child.next_due_date, now));
    if (!trigger) {
      result.skipped++;
      continue;
    }

    const rule = ruleByKey.get(`${child.operator_id}:${trigger}`);
    if (rule && !rule.enabled) {
      result.skipped++;
      result.details.push({
        childId: child.id,
        childName: child.full_name,
        trigger,
        status: "skipped",
        reason: "Rule is turned off",
      });
      continue;
    }

    if (remindedToday.has(child.id) || alreadySentOrQueued.has(child.id)) {
      const reason = remindedToday.has(child.id)
        ? "Already reminded today"
        : "Already reminded (queued/sent)";
      result.skipped++;
      result.details.push({
        childId: child.id,
        childName: child.full_name,
        trigger,
        status: "skipped",
        reason,
      });
      continue;
    }

    if (quotaExhausted.has(child.operator_id)) {
      result.skipped++;
      result.details.push({
        childId: child.id,
        childName: child.full_name,
        trigger,
        status: "skipped",
        reason: "Monthly SMS quota reached",
      });
      continue;
    }

    const parent = parentById.get(child.parent_id);
    const operator = operatorById.get(child.operator_id);
    if (!parent || !operator) {
      result.failed++;
      result.details.push({
        childId: child.id,
        childName: child.full_name,
        trigger,
        status: "failed",
        reason: "Missing parent or operator record",
      });
      continue;
    }

    const access = resolvePlanAccess(
      operator,
      operator.plan_id ? (planById.get(operator.plan_id) ?? null) : null,
      now,
    );
    if (access.blocked || !access.automatedSmsEnabled) {
      result.skipped++;
      result.details.push({
        childId: child.id,
        childName: child.full_name,
        trigger,
        status: "skipped",
        reason: access.blocked
          ? (access.blockReason ?? "Account blocked")
          : "Automated SMS not included in plan",
      });
      continue;
    }

    if (result.sent >= MAX_SENDS_PER_RUN) {
      result.skipped++;
      result.details.push({
        childId: child.id,
        childName: child.full_name,
        trigger,
        status: "skipped",
        reason: "Batch limit reached",
      });
      continue;
    }

    const methods = methodsByOperator.get(child.operator_id) ?? [];
    const method =
      methods.find((item) => item.is_default && item.is_active) ??
      methods.find((item) => item.is_active) ??
      methods[0] ??
      null;

    const template =
      rule?.template?.trim() || DEFAULT_REMINDER_TEMPLATES[trigger];
    const message = renderReminderTemplate(template, {
      parentName: parent.full_name,
      childName: child.full_name,
      amountDueKes: ledger.balanceKes,
      dueDate: child.next_due_date,
      paymentInstructions: buildPaymentInstructions(
        method,
        childPaymentCode(child),
        parent.phone,
      ),
      shuttleName: operator.business_name,
    });

    try {
      const sendResult = await sendHashbackSms(client, {
        operatorId: child.operator_id,
        parentId: parent.id,
        childId: child.id,
        kind: "overdue_reminder",
        to: parent.phone,
        message,
        senderId: operator.sender_id,
      });
      if (sendResult.code) {
        quotaExhausted.add(child.operator_id);
        result.skipped++;
        result.details.push({
          childId: child.id,
          childName: child.full_name,
          trigger,
          status: "skipped",
          reason:
            sendResult.code === "SUBSCRIPTION_INACTIVE"
              ? "Subscription inactive"
              : "Monthly SMS quota reached",
        });
      } else {
        result.sent++;
        remindedToday.add(child.id);
        result.details.push({
          childId: child.id,
          childName: child.full_name,
          trigger,
          status: "sent",
        });
      }
    } catch (cause) {
      result.failed++;
      result.details.push({
        childId: child.id,
        childName: child.full_name,
        trigger,
        status: "failed",
        reason: cause instanceof Error ? cause.message : "SMS failed",
      });
    }
  }

  return result;
}
