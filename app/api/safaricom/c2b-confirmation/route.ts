import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  recordPaymentAndNotify,
  recordWaterfallPayments,
} from "@/lib/payments";
import {
  allocateMpesaPayment,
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
    const unallocated: C2bConfirmationResponse = {
      ResultCode: 0,
      ResultDesc: "Accepted (Unallocated)",
    };
    return NextResponse.json(unallocated);
  }

  try {
    if (allocation.matchedBy === "phone") {
      await recordWaterfallPayments(admin, {
        operatorId: allocation.operatorId,
        parentId: allocation.parentId,
        amountKes,
        receiptCode: payload.TransID,
        notes: `C2B ${payload.TransactionType ?? "payment"} · ${payload.BusinessShortCode}`,
      });
    } else {
      await recordPaymentAndNotify(admin, {
        operatorId: allocation.operatorId,
        parentId: allocation.parentId,
        childId: allocation.childId,
        amountKes,
        channel: "mpesa",
        receiptCode: payload.TransID,
        notes: `C2B ${payload.TransactionType ?? "payment"} · ${payload.BusinessShortCode}`,
      });
    }
  } catch (cause) {
    console.error("[mpesa:c2b] Could not record payment", cause);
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
