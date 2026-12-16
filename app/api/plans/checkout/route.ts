import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { normalizeKenyanPhone } from "@/lib/phone";
import { initiatePlatformStk } from "@/lib/platform-mpesa";

interface CheckoutBody {
  planId?: string;
  phone?: string;
  billingCycle?: "monthly" | "termly";
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const body = (await request.json().catch(() => ({}))) as CheckoutBody;
  if (!body.planId) {
    return NextResponse.json(
      { error: "planId is required." },
      { status: 400 },
    );
  }

  const { data: operator } = await supabase
    .from("operators")
    .select("*")
    .eq("auth_user_id", user.id)
    .single();
  if (!operator) {
    return NextResponse.json(
      { error: "Operator profile not found." },
      { status: 404 },
    );
  }
  if (operator.subscription_status === "suspended") {
    return NextResponse.json(
      { error: "Your account is suspended. Contact the platform admin." },
      { status: 403 },
    );
  }

  const { data: plan } = await supabase
    .from("subscription_plans")
    .select("*")
    .eq("id", body.planId)
    .eq("is_active", true)
    .maybeSingle();
  if (!plan) {
    return NextResponse.json({ error: "Plan not found." }, { status: 404 });
  }

  const billingCycle = body.billingCycle === "termly" ? "termly" : "monthly";
  const amountKes =
    billingCycle === "monthly" ? plan.monthly_price_kes : plan.termly_price_kes;
  if (amountKes <= 0) {
    return NextResponse.json(
      {
        error: `This plan has no ${billingCycle} price set. Contact the platform admin.`,
      },
      { status: 400 },
    );
  }

  const rawPhone = body.phone?.trim() || operator.phone || "";
  let phone: string;
  try {
    phone = normalizeKenyanPhone(rawPhone);
  } catch {
    return NextResponse.json(
      { error: "Enter a valid M-Pesa phone number (2547... or 2541...)." },
      { status: 400 },
    );
  }

  const callbackSecret = process.env.MPESA_CALLBACK_SECRET;
  if (!callbackSecret) {
    return NextResponse.json(
      { error: "MPESA_CALLBACK_SECRET is not configured." },
      { status: 400 },
    );
  }
  const origin = new URL(request.url).origin;
  const callbackUrl = `${origin}/api/safaricom/billing-callback?key=${encodeURIComponent(callbackSecret)}`;

  const { data: pending, error: pendingError } = await supabase
    .from("plan_payment_requests")
    .insert({
      operator_id: operator.id,
      plan_id: plan.id,
      amount_kes: amountKes,
      phone,
      billing_cycle: billingCycle,
      status: "pending",
    })
    .select("*")
    .single();
  if (pendingError || !pending) {
    return NextResponse.json(
      { error: pendingError?.message ?? "Could not start the payment." },
      { status: 500 },
    );
  }

  try {
    const reference = `SUB-${plan.name
      .replace(/[^A-Za-z0-9]/g, "")
      .slice(0, 8)
      .toUpperCase()}`;
    const stk = await initiatePlatformStk({
      phone,
      amountKes,
      accountReference: reference,
      callbackUrl,
    });

    const { data: updated, error: updateError } = await supabase
      .from("plan_payment_requests")
      .update({
        checkout_request_id: stk.checkoutRequestId,
        merchant_request_id: stk.merchantRequestId,
      })
      .eq("id", pending.id)
      .select("*")
      .single();
    if (updateError || !updated) {
      throw new Error(
        `The M-Pesa prompt was sent but could not be linked to your request (${updateError?.message ?? "no row updated"}). Contact support with your M-Pesa receipt.`,
      );
    }

    return NextResponse.json({
      requestId: updated?.id ?? pending.id,
      planName: plan.name,
      amountKes,
      billingCycle,
      phone,
      customerMessage: stk.customerMessage,
    });
  } catch (cause) {
    const message =
      cause instanceof Error
        ? cause.message
        : "Could not send the M-Pesa prompt.";
    await supabase
      .from("plan_payment_requests")
      .update({ status: "failed", result_desc: message })
      .eq("id", pending.id);
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
