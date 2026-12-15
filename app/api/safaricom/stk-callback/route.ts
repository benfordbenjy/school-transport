import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { recordPaymentAndNotify } from "@/lib/payments";
import {
  allocateMpesaPayment,
  callbackMetadataValue,
  isCallbackAuthorized,
  paymentRequestStatusFromResultCode,
  type MpesaCallbackResponse,
  type StkCallbackPayload,
} from "@/lib/mpesa";

export async function POST(request: Request) {
  if (!isCallbackAuthorized(new URL(request.url))) {
    const unauthorized: MpesaCallbackResponse = {
      ResultCode: 1,
      ResultDesc: "Unauthorized",
    };
    return NextResponse.json(unauthorized, { status: 401 });
  }

  const payload = (await request.json().catch(() => null)) as
    | StkCallbackPayload
    | null;
  const callback = payload?.Body?.stkCallback;
  if (!callback) {
    const invalid: MpesaCallbackResponse = {
      ResultCode: 1,
      ResultDesc: "Invalid payload",
    };
    return NextResponse.json(invalid, { status: 400 });
  }

  const acknowledged: MpesaCallbackResponse = {
    ResultCode: 0,
    ResultDesc: "Callback received",
  };

  let admin: ReturnType<typeof createAdminClient>;
  try {
    admin = createAdminClient();
  } catch (cause) {
    console.error("[stk:callback] Admin client unavailable", cause);
    const unavailable: MpesaCallbackResponse = {
      ResultCode: 1,
      ResultDesc: "Server not configured",
    };
    return NextResponse.json(unavailable, { status: 503 });
  }

  const items = callback.CallbackMetadata?.Item;
  const amountKes = Number(callbackMetadataValue(items, "Amount") ?? 0);
  const receipt = String(
    callbackMetadataValue(items, "MpesaReceiptNumber") ?? "",
  );
  const phone = String(callbackMetadataValue(items, "PhoneNumber") ?? "");
  const status = paymentRequestStatusFromResultCode(callback.ResultCode);

  if (callback.CheckoutRequestID) {
    const { data: paymentRequest } = await admin
      .from("payment_requests")
      .select("*")
      .eq("checkout_request_id", callback.CheckoutRequestID)
      .maybeSingle();

    if (paymentRequest) {
      if (paymentRequest.status !== "pending") {
        return NextResponse.json(acknowledged);
      }

      if (status !== "success" || !receipt || amountKes <= 0) {
        await admin
          .from("payment_requests")
          .update({
            status,
            result_code: callback.ResultCode,
            result_desc: callback.ResultDesc,
          })
          .eq("id", paymentRequest.id);
        return NextResponse.json(acknowledged);
      }

      if (!paymentRequest.parent_id || !paymentRequest.child_id) {
        await admin
          .from("payment_requests")
          .update({
            status: "failed",
            result_code: callback.ResultCode,
            result_desc:
              "Payment received but the child or parent record is missing.",
            mpesa_receipt: receipt,
          })
          .eq("id", paymentRequest.id);
        return NextResponse.json(acknowledged);
      }

      try {
        const outcome = await recordPaymentAndNotify(admin, {
          operatorId: paymentRequest.operator_id,
          parentId: paymentRequest.parent_id,
          childId: paymentRequest.child_id,
          amountKes,
          channel: "mpesa",
          receiptCode: receipt,
          notes: `STK push ${callback.CheckoutRequestID}`,
        });
        await admin
          .from("payment_requests")
          .update({
            status: "success",
            result_code: 0,
            result_desc: callback.ResultDesc,
            mpesa_receipt: receipt,
            payment_id: outcome.payment.id,
          })
          .eq("id", paymentRequest.id);
      } catch (cause) {
        await admin
          .from("payment_requests")
          .update({
            status: "failed",
            result_code: callback.ResultCode,
            result_desc: `Payment received but not recorded: ${
              cause instanceof Error ? cause.message : "unknown error"
            }`,
            mpesa_receipt: receipt,
          })
          .eq("id", paymentRequest.id);
      }
      return NextResponse.json(acknowledged);
    }
  }

  if (status !== "success" || !receipt || !phone || amountKes <= 0) {
    return NextResponse.json(acknowledged);
  }

  const allocation = await allocateMpesaPayment(admin, { phone });
  if (
    allocation.status === "unallocated" ||
    !allocation.operatorId ||
    !allocation.parentId ||
    !allocation.childId
  ) {
    console.warn("[stk:callback] Unallocated payment", { receipt, phone });
    return NextResponse.json({
      ResultCode: 0,
      ResultDesc: "Callback received (Unallocated)",
    } satisfies MpesaCallbackResponse);
  }

  try {
    await recordPaymentAndNotify(admin, {
      operatorId: allocation.operatorId,
      parentId: allocation.parentId,
      childId: allocation.childId,
      amountKes,
      channel: "mpesa",
      receiptCode: receipt,
      notes: `STK ${callback.CheckoutRequestID}`,
    });
  } catch (cause) {
    console.error("[stk:callback] Could not record payment", cause);
    const failed: MpesaCallbackResponse = {
      ResultCode: 1,
      ResultDesc: "Could not record payment",
    };
    return NextResponse.json(failed, { status: 500 });
  }

  return NextResponse.json(acknowledged);
}
