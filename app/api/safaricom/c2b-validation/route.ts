import { NextResponse } from "next/server";
import type { Json } from "@/types/database";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  findOperatorIdByShortcode,
  isCallbackAuthorized,
  type C2bConfirmationResponse,
  type C2bValidationPayload,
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
    | C2bValidationPayload
    | null;

  try {
    const admin = createAdminClient();
    const operatorId = payload
      ? await findOperatorIdByShortcode(admin, payload.BusinessShortCode)
      : null;
    await admin.from("mpesa_transactions").insert({
      operator_id: operatorId,
      source: "c2b_validation",
      amount_kes: payload?.TransAmount ? Number(payload.TransAmount) : null,
      phone: payload?.MSISDN ?? null,
      receipt_number: payload?.TransID ?? null,
      account_reference: payload?.BillRefNumber ?? null,
      note: "Validation accepted",
      raw_payload: (payload ?? {}) as unknown as Json,
    });
  } catch (cause) {
    console.error("[mpesa:validation] Could not store payload", cause);
  }

  const accepted: C2bConfirmationResponse = {
    ResultCode: 0,
    ResultDesc: "Accepted",
  };
  return NextResponse.json(accepted);
}
