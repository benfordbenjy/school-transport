import { NextResponse } from "next/server";
import { adminErrorResponse, requirePlatformAdmin } from "@/lib/admin-auth";
import { DEFAULT_SMS_LIMIT, startOfUtcMonth } from "@/lib/sms-usage";
import {
  expiryWithExtension,
  getOperatorSubscriptionState,
} from "@/lib/subscription";
import type { AdminOperatorAction, AdminOperatorSummary } from "@/types";

interface OperatorActionBody {
  operatorId?: string;
  action?: AdminOperatorAction;
  planId?: string;
  days?: number;
  trialEndsAt?: string;
  expiresAt?: string;
}

export async function GET() {
  try {
    const { admin } = await requirePlatformAdmin();
    const [operatorsResult, plansResult, childrenResult, smsResult] =
      await Promise.all([
        admin.from("operators").select("*").order("created_at", {
          ascending: false,
        }),
        admin.from("subscription_plans").select("id, name, monthly_sms_limit"),
        admin.from("children").select("operator_id"),
        admin
          .from("sms_logs")
          .select("operator_id")
          .gte("created_at", startOfUtcMonth())
          .in("status", ["sent", "delivered"]),
      ]);
    if (operatorsResult.error) {
      throw new Error(operatorsResult.error.message);
    }

    const planNameById = new Map(
      (plansResult.data ?? []).map((plan) => [plan.id, plan.name]),
    );
    const planLimitById = new Map(
      (plansResult.data ?? []).map((plan) => [
        plan.id,
        plan.monthly_sms_limit,
      ]),
    );
    const childCounts = new Map<string, number>();
    for (const child of childrenResult.data ?? []) {
      childCounts.set(
        child.operator_id,
        (childCounts.get(child.operator_id) ?? 0) + 1,
      );
    }
    const smsUsage = new Map<string, number>();
    for (const log of smsResult.data ?? []) {
      smsUsage.set(log.operator_id, (smsUsage.get(log.operator_id) ?? 0) + 1);
    }

    const operators: AdminOperatorSummary[] = (operatorsResult.data ?? []).map(
      (row) => ({
        id: row.id,
        businessName: row.business_name,
        ownerName: row.owner_name,
        phone: row.phone,
        email: row.email,
        planId: row.plan_id,
        planName: row.plan_id ? (planNameById.get(row.plan_id) ?? null) : null,
        status: row.subscription_status,
        trialEndsAt: row.trial_ends_at,
        billingCycle: row.billing_cycle,
        subscriptionExpiresAt: row.subscription_expires_at,
        daysRemaining: getOperatorSubscriptionState(row).daysRemaining,
        childrenCount: childCounts.get(row.id) ?? 0,
        smsUsed: smsUsage.get(row.id) ?? 0,
        smsLimit:
          (row.plan_id ? planLimitById.get(row.plan_id) : undefined) ??
          DEFAULT_SMS_LIMIT,
        upgradePlanName: row.upgrade_request_plan_id
          ? (planNameById.get(row.upgrade_request_plan_id) ?? null)
          : null,
        upgradeRequestedAt: row.upgrade_requested_at,
        createdAt: row.created_at,
      }),
    );

    return NextResponse.json({ operators });
  } catch (cause) {
    return adminErrorResponse(cause);
  }
}

export async function POST(request: Request) {
  try {
    const { admin } = await requirePlatformAdmin();
    const body = (await request.json().catch(() => ({}))) as OperatorActionBody;
    if (!body.operatorId || !body.action) {
      return NextResponse.json(
        { error: "operatorId and action are required." },
        { status: 400 },
      );
    }

    const { data: operator } = await admin
      .from("operators")
      .select("*")
      .eq("id", body.operatorId)
      .maybeSingle();
    if (!operator) {
      return NextResponse.json(
        { error: "Operator not found." },
        { status: 404 },
      );
    }

    if (body.action === "change_plan") {
      if (!body.planId) {
        return NextResponse.json(
          { error: "planId is required." },
          { status: 400 },
        );
      }
      const { data: plan } = await admin
        .from("subscription_plans")
        .select("id, name")
        .eq("id", body.planId)
        .maybeSingle();
      if (!plan) {
        return NextResponse.json(
          { error: "Plan not found." },
          { status: 404 },
        );
      }
      const { error } = await admin
        .from("operators")
        .update({ plan_id: plan.id })
        .eq("id", operator.id);
      if (error) throw new Error(error.message);
      return NextResponse.json({
        ok: true,
        message: `Plan changed to ${plan.name}.`,
      });
    }

    if (body.action === "extend_trial") {
      const requestedEnd = body.trialEndsAt
        ? new Date(body.trialEndsAt)
        : null;
      let nextEnd: Date;
      let message: string;

      if (requestedEnd && !Number.isNaN(requestedEnd.getTime())) {
        nextEnd = requestedEnd;
        message = `Trial end set to ${nextEnd.toISOString().slice(0, 10)}.`;
      } else {
        const days = Math.min(365, Math.max(1, Math.round(body.days ?? 14)));
        const currentEnd = operator.trial_ends_at
          ? new Date(operator.trial_ends_at).getTime()
          : 0;
        const base = Math.max(Date.now(), currentEnd);
        nextEnd = new Date(base + days * 86_400_000);
        message = `Trial extended by ${days} days.`;
      }

      const { error } = await admin
        .from("operators")
        .update({
          subscription_status: "trial",
          trial_ends_at: nextEnd.toISOString(),
        })
        .eq("id", operator.id);
      if (error) throw new Error(error.message);
      return NextResponse.json({ ok: true, message });
    }

    if (
      body.action === "activate_monthly" ||
      body.action === "activate_termly"
    ) {
      let days = 30;
      if (body.action === "activate_termly") {
        days = 100;
        if (operator.plan_id) {
          const { data: planRow } = await admin
            .from("subscription_plans")
            .select("term_duration_days")
            .eq("id", operator.plan_id)
            .maybeSingle();
          if (planRow) days = planRow.term_duration_days;
        }
      }
      const nextEnd = expiryWithExtension(
        operator.subscription_expires_at ?? operator.trial_ends_at,
        days,
      );
      const { error } = await admin
        .from("operators")
        .update({
          billing_cycle:
            body.action === "activate_monthly" ? "monthly" : "termly",
          subscription_status: "active",
          subscription_expires_at: nextEnd.toISOString(),
          trial_ends_at: null,
        })
        .eq("id", operator.id);
      if (error) throw new Error(error.message);
      return NextResponse.json({
        ok: true,
        message: `Activated ${body.action === "activate_monthly" ? "monthly" : "termly"} until ${nextEnd.toISOString().slice(0, 10)} (+${days} days).`,
      });
    }

    if (body.action === "set_expiry") {
      if (!body.expiresAt) {
        return NextResponse.json(
          { error: "expiresAt is required." },
          { status: 400 },
        );
      }
      const requested = new Date(body.expiresAt);
      if (Number.isNaN(requested.getTime())) {
        return NextResponse.json(
          { error: "expiresAt is not a valid date." },
          { status: 400 },
        );
      }
      const current = operator.subscription_expires_at ?? operator.trial_ends_at;
      const base = Math.max(
        Date.now(),
        current ? new Date(current).getTime() : 0,
      );
      if (requested.getTime() <= base) {
        return NextResponse.json(
          {
            error: `Choose a date after the current expiry (${new Date(base).toISOString().slice(0, 10)}).`,
          },
          { status: 400 },
        );
      }
      const { error } = await admin
        .from("operators")
        .update({
          subscription_status: "active",
          subscription_expires_at: requested.toISOString(),
        })
        .eq("id", operator.id);
      if (error) throw new Error(error.message);
      return NextResponse.json({
        ok: true,
        message: `Expiry set to ${requested.toISOString().slice(0, 10)}.`,
      });
    }

    if (body.action === "suspend") {
      const { error } = await admin
        .from("operators")
        .update({ subscription_status: "suspended" })
        .eq("id", operator.id);
      if (error) throw new Error(error.message);
      return NextResponse.json({ ok: true, message: "Account suspended." });
    }

    if (body.action === "activate") {
      const { error } = await admin
        .from("operators")
        .update({ subscription_status: "active" })
        .eq("id", operator.id);
      if (error) throw new Error(error.message);
      return NextResponse.json({ ok: true, message: "Account activated." });
    }

    return NextResponse.json({ error: "Unknown action." }, { status: 400 });
  } catch (cause) {
    return adminErrorResponse(cause);
  }
}
