import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { recordPaymentAndNotify } from "@/lib/payments";
import {
  allocateMpesaPayment,
  callbackMetadataValue,
  isCallbackAuthorized,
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

  if (callback.ResultCode !== 0) {
    return NextResponse.json(acknowledged);
  }

  const items = callback.CallbackMetadata?.Item;
  const amountKes = Number(callbackMetadataValue(items, "Amount") ?? 0);
  const receipt = String(
    callbackMetadataValue(items, "MpesaReceiptNumber") ?? "",
  );
  const phone = String(callbackMetadataValue(items, "PhoneNumber") ?? "");

  if (!receipt || !phone || !Number.isFinite(amountKes) || amountKes <= 0) {
    return NextResponse.json(acknowledged);
  }

  let admin: ReturnType<typeof createAdminClient>;
  try {
    admin = createAdminClient();
  } catch (cause) {
    console.error("[mpesa:callback] Admin client unavailable", cause);
    const unavailable: MpesaCallbackResponse = {
      ResultCode: 1,
      ResultDesc: "Server not configured",
    };
    return NextResponse.json(unavailable, { status: 503 });
  }

  const allocation = await allocateMpesaPayment(admin, { phone });

  if (
    allocation.status === "unallocated" ||
    !allocation.operatorId ||
    !allocation.parentId ||
    !allocation.childId
  ) {
    console.warn("[mpesa:callback] Unallocated payment", {
      receipt,
      phone,
    });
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
    console.error("[mpesa:callback] Could not record payment", cause);
    const failed: MpesaCallbackResponse = {
      ResultCode: 1,
      ResultDesc: "Could not record payment",
    };
    return NextResponse.json(failed, { status: 500 });
  }

  return NextResponse.json(acknowledged);
}
