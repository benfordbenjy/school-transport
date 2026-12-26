import { NextResponse } from "next/server";
import type { PaymentChannel } from "@/types";
import { createClient } from "@/lib/supabase/server";
import {
  recordDistributedPayments,
  recordPaymentAndNotify,
} from "@/lib/payments";

interface ManualPaymentBody {
  childId?: string;
  amountKes?: number;
  channel?: PaymentChannel;
  mpesaReceipt?: string;
  notes?: string;
  inboxId?: string;
  splitEvenly?: boolean;
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const body = (await request.json().catch(() => ({}))) as ManualPaymentBody;
  const amountKes = Number(body.amountKes);
  if (!body.childId || !Number.isFinite(amountKes) || amountKes <= 0) {
    return NextResponse.json(
      { error: "childId and a positive amountKes are required." },
      { status: 400 },
    );
  }

  const [
    { data: child, error: childError },
    { data: operator, error: operatorError },
  ] = await Promise.all([
    supabase.from("children").select("*").eq("id", body.childId).single(),
    supabase
      .from("operators")
      .select("*")
      .eq("auth_user_id", user.id)
      .single(),
  ]);
  if (childError || !child) {
    return NextResponse.json({ error: "Child not found." }, { status: 404 });
  }
  if (operatorError || !operator) {
    return NextResponse.json(
      { error: "Operator profile not found." },
      { status: 404 },
    );
  }

  try {
    if (body.splitEvenly) {
      const distributed = await recordDistributedPayments(supabase, {
        operatorId: operator.id,
        parentId: child.parent_id,
        amountKes,
        receiptCode: body.mpesaReceipt?.trim().toUpperCase() || null,
        notes: body.notes?.trim() || null,
        strategy: "even",
      });
      return NextResponse.json({
        mode: "split",
        splits: distributed.splits,
        remainingBalanceKes: distributed.remainingBalanceKes,
        sms: distributed.sms
          ? {
              status: distributed.sms.status,
              sent: distributed.sms.sent,
              errorCode: distributed.sms.errorCode,
              errorReason: distributed.sms.errorReason,
              logId: distributed.sms.logId,
              mode: distributed.sms.mode,
            }
          : null,
        smsError: distributed.smsError,
      });
    }

    const result = await recordPaymentAndNotify(supabase, {
      operatorId: operator.id,
      parentId: child.parent_id,
      childId: child.id,
      amountKes,
      channel: body.channel ?? "mpesa",
      receiptCode: body.mpesaReceipt?.trim().toUpperCase() || null,
      notes: body.notes?.trim() || null,
    });
    let inboxError: string | null = null;
    if (body.inboxId) {
      const { error: updateError } = await supabase
        .from("mpesa_transactions")
        .update({
          operator_id: operator.id,
          parent_id: child.parent_id,
          child_id: child.id,
          payment_id: result.payment.id,
          allocation_status: "allocated",
          note: "Assigned manually from the inbox",
        })
        .eq("id", body.inboxId);
      if (updateError) {
        console.error("[payments] Could not update inbox entry", updateError);
        inboxError = updateError.message;
      }
    }

    return NextResponse.json({
      paymentId: result.payment.id,
      remainingBalanceKes: result.remainingBalanceKes,
      sms: result.sms
        ? {
            status: result.sms.status,
            sent: result.sms.sent,
            errorCode: result.sms.errorCode,
            errorReason: result.sms.errorReason,
            logId: result.sms.logId,
            mode: result.sms.mode,
          }
        : null,
      smsError: result.smsError,
      inboxError,
    });
  } catch (cause) {
    return NextResponse.json(
      {
        error:
          cause instanceof Error
            ? cause.message
            : "Could not record the payment.",
      },
      { status: 500 },
    );
  }
}
