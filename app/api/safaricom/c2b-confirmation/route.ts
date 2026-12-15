import { NextResponse } from "next/server";
import type { Json } from "@/types/database";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  recordPaymentAndNotify,
  recordDistributedPayments,
} from "@/lib/payments";
import {
  allocateMpesaPayment,
  findOperatorIdByShortcode,
  isCallbackAuthorized,
  type C2bConfirmationPayload,
  type C2bConfirmationResponse,
} from "@/lib/mpesa";

export async function POST(request: Request) {
  if (!isCallbackAuthorized(new URL(request.url))) {
    const unauthorized: C2bConfirmationResponse = {
      ResultCode: 1,
      ResultDesc: "Unauthorized",
    };
    return NextResponse.json(unauthorized, { status: 401 });
  }

  const payload = (await request.json().catch(() => null)) as
    | C2bConfirmationPayload
    | null;
  const amountKes = Number(payload?.TransAmount ?? 0);
  if (
    !payload?.TransID ||
    !payload.MSISDN ||
    !Number.isFinite(amountKes) ||
    amountKes <= 0
  ) {
    const invalid: C2bConfirmationResponse = {
      ResultCode: 1,
      ResultDesc: "Invalid payload",
    };
    return NextResponse.json(invalid, { status: 400 });
  }

  let admin: ReturnType<typeof createAdminClient>;
  try {
    admin = createAdminClient();
  } catch (cause) {
    console.error("[mpesa:c2b] Admin client unavailable", cause);
    const unavailable: C2bConfirmationResponse = {
      ResultCode: 1,
      ResultDesc: "Server not configured",
    };
    return NextResponse.json(unavailable, { status: 503 });
  }

  const inboxOperatorId = await findOperatorIdByShortcode(
    admin,
    payload.BusinessShortCode,
  );
  const { data: inboxRow } = await admin
    .from("mpesa_transactions")
    .insert({
      operator_id: inboxOperatorId,
      source: "c2b_confirmation",
      amount_kes: amountKes,
      phone: payload.MSISDN,
      receipt_number: payload.TransID,
      account_reference: payload.BillRefNumber ?? null,
      raw_payload: payload as unknown as Json,
    })
    .select("id")
    .single();

  const allocation = await allocateMpesaPayment(admin, {
    accountReference: payload.BillRefNumber ?? null,
    phone: payload.MSISDN,
  });

  if (
    allocation.status === "unallocated" ||
    !allocation.operatorId ||
    !allocation.parentId ||
    !allocation.childId
  ) {
    console.warn("[mpesa:c2b] Unallocated payment", {
      transId: payload.TransID,
      reference: payload.BillRefNumber ?? null,
    });
    if (inboxRow) {
      await admin
        .from("mpesa_transactions")
        .update({
          allocation_status: "unallocated",
          note: allocation.reason,
        })
        .eq("id", inboxRow.id);
    }
    const unallocated: C2bConfirmationResponse = {
      ResultCode: 0,
      ResultDesc: "Accepted (Unallocated)",
    };
    return NextResponse.json(unallocated);
  }

  try {
    const { data: existingPayment } = await admin
      .from("payments")
      .select("id")
      .eq("operator_id", allocation.operatorId)
      .eq("mpesa_receipt", payload.TransID)
      .limit(1)
      .maybeSingle();
    if (existingPayment) {
      if (inboxRow) {
        await admin
          .from("mpesa_transactions")
          .update({
            allocation_status: "allocated",
            payment_id: existingPayment.id,
            note: "Duplicate callback - payment already recorded",
          })
          .eq("id", inboxRow.id);
      }
      const duplicate: C2bConfirmationResponse = {
        ResultCode: 0,
        ResultDesc: "Accepted (Duplicate)",
      };
      return NextResponse.json(duplicate);
    }

    let recordedPaymentId: string | null = null;
    if (allocation.matchedBy === "phone") {
      const outcome = await recordDistributedPayments(admin, {
        operatorId: allocation.operatorId,
        parentId: allocation.parentId,
        amountKes,
        receiptCode: payload.TransID,
        notes: `C2B ${payload.TransactionType ?? "payment"} · ${payload.BusinessShortCode}`,
      });
      recordedPaymentId = outcome.payments[0]?.id ?? null;
    } else {
      const outcome = await recordPaymentAndNotify(admin, {
        operatorId: allocation.operatorId,
        parentId: allocation.parentId,
        childId: allocation.childId,
        amountKes,
        channel: "mpesa",
        receiptCode: payload.TransID,
        notes: `C2B ${payload.TransactionType ?? "payment"} · ${payload.BusinessShortCode}`,
      });
      recordedPaymentId = outcome.payment.id;
    }
    if (inboxRow) {
      await admin
        .from("mpesa_transactions")
        .update({
          operator_id: allocation.operatorId,
          parent_id: allocation.parentId,
          child_id: allocation.childId,
          allocation_status: "allocated",
          payment_id: recordedPaymentId,
        })
        .eq("id", inboxRow.id);
    }
  } catch (cause) {
    console.error("[mpesa:c2b] Could not record payment", cause);
    if (inboxRow) {
      await admin
        .from("mpesa_transactions")
        .update({
          allocation_status: "failed",
          note:
            cause instanceof Error
              ? cause.message
              : "Could not record payment",
        })
        .eq("id", inboxRow.id);
    }
    const failed: C2bConfirmationResponse = {
      ResultCode: 1,
      ResultDesc: "Could not record payment",
    };
    return NextResponse.json(failed, { status: 500 });
  }

  const accepted: C2bConfirmationResponse = {
    ResultCode: 0,
    ResultDesc: "Accepted",
  };
  return NextResponse.json(accepted);
}
