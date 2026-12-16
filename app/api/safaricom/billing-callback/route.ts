import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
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
    console.error("[billing:callback] Admin client unavailable", cause);
    const unavailable: MpesaCallbackResponse = {
      ResultCode: 1,
      ResultDesc: "Server not configured",
    };
    return NextResponse.json(unavailable, { status: 503 });
  }

  if (!callback.CheckoutRequestID) {
    return NextResponse.json(acknowledged);
  }

  const { data: planRequest } = await admin
    .from("plan_payment_requests")
    .select("*")
    .eq("checkout_request_id", callback.CheckoutRequestID)
    .maybeSingle();

  if (!planRequest || planRequest.status !== "pending") {
    return NextResponse.json(acknowledged);
  }

  const status = paymentRequestStatusFromResultCode(callback.ResultCode);
  const items = callback.CallbackMetadata?.Item;
  const receipt = String(
    callbackMetadataValue(items, "MpesaReceiptNumber") ?? "",
  );

  if (status !== "success" || !receipt) {
    await admin
      .from("plan_payment_requests")
      .update({
        status,
        result_code: callback.ResultCode,
        result_desc: callback.ResultDesc,
      })
      .eq("id", planRequest.id);
    return NextResponse.json(acknowledged);
  }

  try {
    const { error: operatorError } = await admin
      .from("operators")
      .update({
        plan_id: planRequest.plan_id,
        subscription_status: "active",
        trial_ends_at: null,
        upgrade_request_plan_id: null,
        upgrade_requested_at: null,
      })
      .eq("id", planRequest.operator_id);
    if (operatorError) throw new Error(operatorError.message);

    await admin
      .from("plan_payment_requests")
      .update({
        status: "success",
        result_code: 0,
        result_desc: callback.ResultDesc,
        mpesa_receipt: receipt,
        paid_at: new Date().toISOString(),
      })
      .eq("id", planRequest.id);
  } catch (cause) {
    console.error("[billing:callback] Could not activate plan", cause);
    await admin
      .from("plan_payment_requests")
      .update({
        status: "failed",
        result_code: callback.ResultCode,
        result_desc: `Payment received but plan activation failed: ${
          cause instanceof Error ? cause.message : "unknown error"
        }`,
        mpesa_receipt: receipt,
      })
      .eq("id", planRequest.id);
  }

  return NextResponse.json(acknowledged);
}
