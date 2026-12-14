import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { recordPaymentAndNotify } from "@/lib/payments";
import {
  generateReceiptCode,
  type StkPushInput,
  type StkPushResponse,
} from "@/lib/mpesa";

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const body = (await request.json().catch(() => ({}))) as Partial<StkPushInput>;
  const amountKes = Number(body.amountKes);
  if (!body.childId || !Number.isFinite(amountKes) || amountKes <= 0) {
    return NextResponse.json(
      { error: "childId and a positive amountKes are required." },
      { status: 400 },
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

  try {
    const receiptCode = generateReceiptCode();
    const result = await recordPaymentAndNotify(supabase, {
      operatorId: operator.id,
      parentId: child.parent_id,
      childId: child.id,
      amountKes,
      channel: "mpesa",
      receiptCode,
      notes: `Simulated ${
        body.channel === "till" ? "Buy Goods" : "Paybill"
      } payment`,
    });

    const response: StkPushResponse = {
      MerchantRequestID: `SIM-${crypto.randomUUID().slice(0, 8).toUpperCase()}`,
      CheckoutRequestID: `ws_CO_${Date.now()}`,
      ResponseCode: "0",
      ResponseDescription: "Success. Request accepted for processing",
      CustomerMessage: "Success. Request accepted for processing",
      simulated: true,
      allocation: {
        status: "allocated",
        childName: child.full_name,
        receiptCode,
        remainingBalanceKes: result.remainingBalanceKes,
        smsStatus: result.sms?.status ?? null,
        smsError: result.smsError,
      },
    };
    return NextResponse.json(response);
  } catch (cause) {
    return NextResponse.json(
      {
        error:
          cause instanceof Error
            ? cause.message
            : "Could not simulate the payment.",
      },
      { status: 500 },
    );
  }
}
