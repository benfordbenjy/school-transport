import { NextResponse } from "next/server";
import type { PaymentChannel } from "@/types";
import { createClient } from "@/lib/supabase/server";
import { recordPaymentAndNotify } from "@/lib/payments";

interface ManualPaymentBody {
  childId?: string;
  amountKes?: number;
  channel?: PaymentChannel;
  mpesaReceipt?: string;
  notes?: string;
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
    const result = await recordPaymentAndNotify(supabase, {
      operatorId: operator.id,
      parentId: child.parent_id,
      childId: child.id,
      amountKes,
      channel: body.channel ?? "mpesa",
      receiptCode: body.mpesaReceipt?.trim().toUpperCase() || null,
      notes: body.notes?.trim() || null,
    });
    return NextResponse.json({
      paymentId: result.payment.id,
      remainingBalanceKes: result.remainingBalanceKes,
      smsStatus: result.sms?.status ?? null,
      smsError: result.smsError,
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
