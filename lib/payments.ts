import type { SupabaseClient } from "@supabase/supabase-js";
import type { PaymentChannel } from "@/types";
import type { Database, PaymentRow } from "@/types/database";
import {
  computeLedger,
  splitEvenly,
  splitWaterfall,
  type WaterfallSplit,
} from "@/lib/billing";
import {
  sendPaymentReceipt,
  type HashbackSendResult,
} from "@/lib/hashback";
import { currentPeriod } from "@/lib/queries";

export interface RecordPaymentInput {
  operatorId: string;
  parentId: string;
  childId: string;
  amountKes: number;
  channel: PaymentChannel;
  receiptCode: string | null;
  notes?: string | null;
  period?: string;
  sendReceipt?: boolean;
}

export interface RecordPaymentResult {
  payment: PaymentRow;
  remainingBalanceKes: number;
  sms: HashbackSendResult | null;
  smsError: string | null;
}

export async function recordPaymentAndNotify(
  supabase: SupabaseClient<Database>,
  input: RecordPaymentInput,
): Promise<RecordPaymentResult> {
  const [
    { data: child, error: childError },
    { data: parent, error: parentError },
    { data: operator, error: operatorError },
    { data: existingPayments, error: paymentsError },
  ] = await Promise.all([
    supabase.from("children").select("*").eq("id", input.childId).single(),
    supabase.from("parents").select("*").eq("id", input.parentId).single(),
    supabase.from("operators").select("*").eq("id", input.operatorId).single(),
    supabase
      .from("payments")
      .select("period, paid_kes")
      .eq("child_id", input.childId),
  ]);

  if (childError || !child) {
    throw new Error(childError?.message ?? "Child not found.");
  }
  if (parentError || !parent) {
    throw new Error(parentError?.message ?? "Parent contact not found.");
  }
  if (operatorError || !operator) {
    throw new Error(operatorError?.message ?? "Operator not found.");
  }
  if (paymentsError) throw new Error(paymentsError.message);

  const period = input.period ?? currentPeriod();

  const ledgerAfter = computeLedger({
    feeKes: child.monthly_fee_kes,
    nextDueDate: child.next_due_date,
    billingCycle: child.billing_cycle,
    enrolledAt: child.created_at,
    payments: [
      ...(existingPayments ?? []),
      { period, paid_kes: input.amountKes },
    ],
  });

  const { data: payment, error: insertError } = await supabase
    .from("payments")
    .insert({
      operator_id: input.operatorId,
      parent_id: input.parentId,
      child_id: child.id,
      period,
      amount_kes: child.monthly_fee_kes,
      paid_kes: input.amountKes,
      status: ledgerAfter.balanceKes === 0 ? "paid" : "partial",
      channel: input.channel,
      mpesa_receipt: input.receiptCode,
      due_date: child.next_due_date ?? `${period}-05`,
      paid_at: new Date().toISOString(),
      notes: input.notes ?? null,
    })
    .select("*")
    .single();
  if (insertError) throw new Error(insertError.message);

  let sms: HashbackSendResult | null = null;
  let smsError: string | null = null;
  if (input.sendReceipt !== false) {
    try {
      sms = await sendPaymentReceipt(supabase, {
        operatorId: input.operatorId,
        parentId: input.parentId,
        childId: child.id,
        paymentId: payment.id,
        toPhone: parent.phone,
        childName: child.full_name,
        amountKes: input.amountKes,
        receiptCode: input.receiptCode,
        remainingBalanceKes: ledgerAfter.balanceKes,
        businessName: operator.business_name,
        senderId: operator.sender_id,
      });
      if (sms.code === "SMS_QUOTA_EXCEEDED") {
        smsError = `Monthly SMS limit reached (${sms.used}/${sms.limit}). The receipt SMS was not sent.`;
      } else if (sms.code === "INSUFFICIENT_SMS_CREDITS") {
        smsError = "SMS provider account has no active credits. The receipt SMS was not sent.";
      } else if (sms.code === "NO_SMS_PROVIDER") {
        smsError = "No active SMS provider or API key is connected. The receipt SMS was not sent.";
      } else if (!sms.sent) {
        smsError = sms.errorReason ?? "Receipt SMS was not sent.";
      }
    } catch (cause) {
      smsError =
        cause instanceof Error ? cause.message : "Receipt SMS failed.";
    }
  }

  return {
    payment,
    remainingBalanceKes: ledgerAfter.balanceKes,
    sms,
    smsError,
  };
}

export interface DistributedPaymentResult {
  splits: WaterfallSplit[];
  payments: PaymentRow[];
  remainingBalanceKes: number;
  sms: HashbackSendResult | null;
  smsError: string | null;
}

export async function recordDistributedPayments(
  supabase: SupabaseClient<Database>,
  input: {
    operatorId: string;
    parentId: string;
    amountKes: number;
    receiptCode: string | null;
    notes?: string | null;
    strategy?: "waterfall" | "even";
  },
): Promise<DistributedPaymentResult> {
  const [
    { data: parent },
    { data: operator },
    { data: children, error: childrenError },
  ] = await Promise.all([
    supabase.from("parents").select("*").eq("id", input.parentId).single(),
    supabase.from("operators").select("*").eq("id", input.operatorId).single(),
    supabase
      .from("children")
      .select("*")
      .eq("parent_id", input.parentId)
      .eq("operator_id", input.operatorId),
  ]);
  if (!parent) throw new Error("Parent contact not found.");
  if (!operator) throw new Error("Operator not found.");
  if (childrenError) throw new Error(childrenError.message);
  if (!children || children.length === 0) {
    throw new Error("This parent has no registered children.");
  }

  const { data: payments, error: paymentsError } = await supabase
    .from("payments")
    .select("child_id, period, paid_kes")
    .in(
      "child_id",
      children.map((child) => child.id),
    );
  if (paymentsError) throw new Error(paymentsError.message);

  const waterfallChildren = children.map((child) => {
    const ledger = computeLedger({
      feeKes: child.monthly_fee_kes,
      nextDueDate: child.next_due_date,
      billingCycle: child.billing_cycle,
      enrolledAt: child.created_at,
      payments: (payments ?? []).filter(
        (payment) => payment.child_id === child.id,
      ),
    });
    return {
      childId: child.id,
      childName: child.full_name,
      balanceKes: ledger.balanceKes,
      feeKes: child.monthly_fee_kes,
    };
  });

  const splits =
    input.strategy === "even"
      ? splitEvenly(waterfallChildren, input.amountKes)
      : splitWaterfall(waterfallChildren, input.amountKes);
  if (splits.length === 0) throw new Error("Nothing to allocate.");

  const inserted: PaymentRow[] = [];
  for (const split of splits) {
    const outcome = await recordPaymentAndNotify(supabase, {
      operatorId: input.operatorId,
      parentId: input.parentId,
      childId: split.childId,
      amountKes: split.amountKes,
      channel: "mpesa",
      receiptCode: input.receiptCode,
      notes: input.notes,
      sendReceipt: false,
    });
    inserted.push(outcome.payment);
  }

  const totalBalance = waterfallChildren.reduce(
    (sum, child) => sum + child.balanceKes,
    0,
  );
  const totalSplit = splits.reduce((sum, split) => sum + split.amountKes, 0);
  const remainingBalanceKes = Math.max(0, totalBalance - totalSplit);

  const recipientLabel =
    splits.length === 1
      ? splits[0].childName
      : splits.map((split) => split.childName).join(", ");

  let sms: HashbackSendResult | null = null;
  let smsError: string | null = null;
  try {
    sms = await sendPaymentReceipt(supabase, {
      operatorId: input.operatorId,
      parentId: input.parentId,
      childId: splits[0].childId,
      paymentId: inserted[0].id,
      toPhone: parent.phone,
      childName: recipientLabel,
      amountKes: totalSplit,
      receiptCode: input.receiptCode,
      remainingBalanceKes,
      businessName: operator.business_name,
      senderId: operator.sender_id,
    });
    if (sms.code === "SMS_QUOTA_EXCEEDED") {
      smsError = `Monthly SMS limit reached (${sms.used}/${sms.limit}). The receipt was not sent.`;
    } else if (sms.code === "INSUFFICIENT_SMS_CREDITS") {
      smsError = "SMS provider account has no active credits. The receipt SMS was not sent.";
    } else if (sms.code === "NO_SMS_PROVIDER") {
      smsError = "No active SMS provider or API key is connected. The receipt SMS was not sent.";
    } else if (!sms.sent) {
      smsError = sms.errorReason ?? "Receipt SMS was not sent.";
    }
  } catch (cause) {
    smsError = cause instanceof Error ? cause.message : "Receipt SMS failed.";
  }

  return {
    splits,
    payments: inserted,
    remainingBalanceKes,
    sms,
    smsError,
  };
}
