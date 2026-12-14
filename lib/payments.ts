import type { SupabaseClient } from "@supabase/supabase-js";
import type { PaymentChannel } from "@/types";
import type { Database, PaymentRow } from "@/types/database";
import { computeLedger } from "@/lib/billing";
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
  const { data: child, error: childError } = await supabase
    .from("children")
    .select("*")
    .eq("id", input.childId)
    .single();
  if (childError || !child) {
    throw new Error(childError?.message ?? "Child not found.");
  }

  const { data: parent, error: parentError } = await supabase
    .from("parents")
    .select("*")
    .eq("id", input.parentId)
    .single();
  if (parentError || !parent) {
    throw new Error(parentError?.message ?? "Parent contact not found.");
  }

  const { data: operator, error: operatorError } = await supabase
    .from("operators")
    .select("*")
    .eq("id", input.operatorId)
    .single();
  if (operatorError || !operator) {
    throw new Error(operatorError?.message ?? "Operator not found.");
  }

  const period = input.period ?? currentPeriod();
  const { data: existingPayments, error: paymentsError } = await supabase
    .from("payments")
    .select("period, paid_kes")
    .eq("child_id", child.id);
  if (paymentsError) throw new Error(paymentsError.message);

  const ledgerAfter = computeLedger({
    feeKes: child.monthly_fee_kes,
    nextDueDate: child.next_due_date,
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
