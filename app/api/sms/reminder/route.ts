import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { getOperatorAccess } from "@/lib/plan-server";
import { sendHashbackSms } from "@/lib/hashback";
import { currentPeriod } from "@/lib/queries";
import {
  ON_DEMAND_REMINDER_TEMPLATE,
  buildPaymentInstructions,
  childPaymentCode,
  renderReminderTemplate,
  startOfNairobiDay,
} from "@/lib/reminder-templates";

interface ReminderBody {
  childId?: string;
}

interface ReminderRunResponse {
  ok: boolean;
  childId: string;
  status:
    | "queued"
    | "sent"
    | "delivered"
    | "failed"
    | "blocked_no_provider"
    | "blocked_quota"
    | "blocked_no_credits";
  sent: boolean;
  code: string | null;
  errorCode: string | null;
  errorReason: string | null;
  logId: string | null;
  mode: string;
  duplicate: boolean;
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const body = (await request.json().catch(() => ({}))) as ReminderBody;
  if (!body.childId) {
    return NextResponse.json(
      { error: "childId is required." },
      { status: 400 },
    );
  }

  const { data: operator, error: operatorError } = await supabase
    .from("operators")
    .select("*")
    .eq("auth_user_id", user.id)
    .single();
  if (operatorError || !operator) {
    return NextResponse.json(
      { error: "Operator profile not found." },
      { status: 404 },
    );
  }

  const access = await getOperatorAccess(supabase, operator);
  if (!access.automatedSmsEnabled) {
    return NextResponse.json(
      {
        error: access.blocked
          ? access.blockReason
          : "Automated SMS is not included in your current plan. Upgrade to send reminders.",
      },
      { status: 403 },
    );
  }

  const { data: child, error: childError } = await supabase
    .from("children")
    .select("*")
    .eq("id", body.childId)
    .single();
  if (childError || !child) {
    return NextResponse.json({ error: "Child not found." }, { status: 404 });
  }

  const { data: parent, error: parentError } = await supabase
    .from("parents")
    .select("*")
    .eq("id", child.parent_id)
    .single();
  if (parentError || !parent) {
    return NextResponse.json(
      { error: "Parent contact not found." },
      { status: 404 },
    );
  }

  // ---- Dedup: never create duplicate active reminder rows for the same child.
  const todayStart = startOfNairobiDay(new Date()).toISOString();
  const { data: existingLogs } = await supabase
    .from("sms_logs")
    .select(
      "id, status, error_reason, error_code, created_at, provider_message_id",
    )
    .eq("operator_id", operator.id)
    .eq("child_id", child.id)
    .eq("kind", "overdue_reminder")
    .gte("created_at", todayStart)
    .order("created_at", { ascending: false })
    .limit(1);

  const latest = existingLogs?.[0] ?? null;
  if (
    latest &&
    (latest.status === "sent" ||
      latest.status === "delivered" ||
      latest.status === "queued")
  ) {
    // A reminder already exists for this child today. Return the persisted
    // truth instead of creating a duplicate row.
    revalidatePath("/children");
    revalidatePath("/sms-logs");
    return NextResponse.json<ReminderRunResponse>({
      ok: true,
      childId: child.id,
      status: latest.status,
      sent:
        latest.status === "sent" || latest.status === "delivered",
      code: latest.status === "queued" ? null : null,
      errorCode: latest.error_code ?? null,
      errorReason: latest.error_reason ?? null,
      logId: latest.id,
      mode: "existing",
      duplicate: true,
    });
  }

  const { data: payments } = await supabase
    .from("payments")
    .select("paid_kes")
    .eq("child_id", child.id)
    .eq("period", currentPeriod());
  const paidKes = (payments ?? []).reduce(
    (sum, payment) => sum + payment.paid_kes,
    0,
  );
  const balanceKes = Math.max(0, child.monthly_fee_kes - paidKes);

  const { data: method } = await supabase
    .from("payment_methods")
    .select("*")
    .eq("operator_id", operator.id)
    .eq("is_active", true)
    .order("is_default", { ascending: false })
    .limit(1)
    .maybeSingle();

  const message = renderReminderTemplate(ON_DEMAND_REMINDER_TEMPLATE, {
    parentName: parent.full_name,
    childName: child.full_name,
    amountDueKes: balanceKes,
    dueDate: child.next_due_date,
    paymentInstructions: buildPaymentInstructions(
      method,
      childPaymentCode(child),
      parent.phone,
    ),
    shuttleName: operator.business_name,
  });

  let result;
  try {
    result = await sendHashbackSms(supabase, {
      operatorId: operator.id,
      parentId: parent.id,
      childId: child.id,
      kind: "overdue_reminder",
      to: parent.phone,
      message,
      senderId: operator.sender_id,
    });
  } catch (cause) {
    // sendHashbackSms throws only when the sms_logs write itself fails — a
    // real server error that must surface as non-2xx, never swallowed.
    return NextResponse.json(
      {
        error:
          cause instanceof Error
            ? cause.message
            : "Could not send the reminder.",
      },
      { status: 500 },
    );
  }

  // Always return 200 with the persisted row's truthful status (queued /
  // sent / delivered / blocked_*). The client derives the Remind button state
  // from this payload, never from ephemeral local state.
  const status: ReminderRunResponse["status"] =
    result.status === "simulated_sandbox" ? "queued" : result.status;
  revalidatePath("/children");
  revalidatePath("/sms-logs");
  revalidatePath("/dashboard");
  return NextResponse.json<ReminderRunResponse>({
    ok: true,
    childId: child.id,
    status,
    sent: result.sent,
    code: result.code,
    errorCode: result.errorCode,
    errorReason: result.errorReason,
    logId: result.logId,
    mode: result.mode,
    duplicate: false,
  });
}
