import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { normalizeKenyanPhone } from "@/lib/phone";
import {
  darajaTimestamp,
  type DarajaStkResponse,
  type StkInitInput,
  type StkInitResponse,
} from "@/lib/mpesa";

interface DarajaTokenResponse {
  access_token?: string;
  errorMessage?: string;
}

function darajaBaseUrl(): string {
  return process.env.MPESA_ENVIRONMENT === "production"
    ? "https://api.safaricom.co.ke"
    : "https://sandbox.safaricom.co.ke";
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const body = (await request.json().catch(() => ({}))) as Partial<StkInitInput>;
  const amountKes = Math.round(Number(body.amountKes));
  if (!body.childId || !Number.isFinite(amountKes) || amountKes <= 0) {
    return NextResponse.json(
      { error: "childId and a positive amountKes are required." },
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

  const { data: child } = await supabase
    .from("children")
    .select("*")
    .eq("id", body.childId)
    .single();
  if (!child) {
    return NextResponse.json({ error: "Child not found." }, { status: 404 });
  }

  const { data: parent } = await supabase
    .from("parents")
    .select("*")
    .eq("id", child.parent_id)
    .single();
  if (!parent) {
    return NextResponse.json(
      { error: "Parent contact not found." },
      { status: 404 },
    );
  }

  let phone: string;
  try {
    phone = normalizeKenyanPhone(parent.phone);
  } catch {
    return NextResponse.json(
      { error: "The parent phone number is not a valid Kenyan number." },
      { status: 400 },
    );
  }

  const { data: methods } = await supabase
    .from("payment_methods")
    .select("*")
    .eq("operator_id", operator.id)
    .eq("is_active", true)
    .order("is_default", { ascending: false });
  const usableMethods = (methods ?? []).filter(
    (item) =>
      item.daraja_consumer_key &&
      item.daraja_consumer_secret &&
      item.daraja_passkey,
  );
  const method = body.methodId
    ? usableMethods.find((item) => item.id === body.methodId)
    : usableMethods[0];
  if (!method) {
    return NextResponse.json(
      {
        error: body.methodId
          ? "That payment method is missing Daraja credentials or is inactive."
          : "Add Daraja consumer key, secret and passkey to an active M-Pesa method first.",
      },
      { status: 400 },
    );
  }

  const consumerKey = method.daraja_consumer_key;
  const consumerSecret = method.daraja_consumer_secret;
  const passkey = method.daraja_passkey;
  if (!consumerKey || !consumerSecret || !passkey) {
    return NextResponse.json(
      {
        error:
          "Add Daraja consumer key, secret and passkey to an active M-Pesa method first.",
      },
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

  const businessShortcode =
    method.kind === "paybill"
      ? method.paybill_number
      : (method.store_shortcode ?? method.till_number);
  const partyB =
    method.kind === "paybill" ? businessShortcode : method.till_number;
  if (!businessShortcode || !partyB) {
    return NextResponse.json(
      { error: "The payment method is missing a shortcode." },
      { status: 400 },
    );
  }

  const timestamp = darajaTimestamp();
  const password = Buffer.from(
    `${businessShortcode}${passkey}${timestamp}`,
  ).toString("base64");
  const callbackUrl = `${new URL(request.url).origin}/api/safaricom/stk-callback?key=${encodeURIComponent(callbackSecret)}`;
  const accountReference = (
    child.payment_code ?? `CH-${child.id.slice(0, 3).toUpperCase()}`
  ).slice(0, 12);

  const { data: pending, error: pendingError } = await supabase
    .from("payment_requests")
    .insert({
      operator_id: operator.id,
      parent_id: parent.id,
      child_id: child.id,
      method_id: method.id,
      amount_kes: amountKes,
      phone,
      status: "pending",
    })
    .select("*")
    .single();
  if (pendingError || !pending) {
    return NextResponse.json(
      {
        error:
          pendingError?.message ?? "Could not create the payment request.",
      },
      { status: 500 },
    );
  }

  try {
    const credentials = Buffer.from(
      `${consumerKey.trim()}:${consumerSecret.trim()}`,
    ).toString("base64");
    const tokenResponse = await fetch(
      `${darajaBaseUrl()}/oauth/v1/generate?grant_type=client_credentials`,
      {
        headers: { Authorization: `Basic ${credentials}` },
        cache: "no-store",
        signal: AbortSignal.timeout(15000),
      },
    );
    const tokenPayload = (await tokenResponse
      .json()
      .catch(() => null)) as DarajaTokenResponse | null;
    if (!tokenResponse.ok || !tokenPayload?.access_token) {
      const message =
        tokenPayload?.errorMessage ??
        `Daraja token request failed (${tokenResponse.status}).`;
      await supabase
        .from("payment_requests")
        .update({ status: "failed", result_desc: message })
        .eq("id", pending.id);
      return NextResponse.json({ error: message }, { status: 502 });
    }

    const stkResponse = await fetch(
      `${darajaBaseUrl()}/mpesa/stkpush/v1/processrequest`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${tokenPayload.access_token.trim()}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          BusinessShortCode: businessShortcode,
          Password: password,
          Timestamp: timestamp,
          TransactionType:
            method.kind === "paybill"
              ? "CustomerPayBillOnline"
              : "CustomerBuyGoodsOnline",
          Amount: amountKes,
          PartyA: phone,
          PartyB: partyB,
          PhoneNumber: phone,
          CallBackURL: callbackUrl,
          AccountReference: accountReference,
          TransactionDesc: "School transport",
        }),
        cache: "no-store",
        signal: AbortSignal.timeout(20000),
      },
    );
    const stkResult = (await stkResponse
      .json()
      .catch(() => null)) as DarajaStkResponse | null;

    if (!stkResponse.ok || stkResult?.ResponseCode !== "0") {
      const detail =
        stkResult?.errorMessage ??
        stkResult?.ResponseDescription ??
        `Daraja rejected the request (${stkResponse.status}).`;
      const message = `Daraja rejected ${
        method.kind === "paybill" ? "Paybill" : "Till"
      } ${businessShortcode}${method.kind === "till" ? ` (till ${partyB})` : ""}: ${detail}`;
      await supabase
        .from("payment_requests")
        .update({ status: "failed", result_desc: message })
        .eq("id", pending.id);
      return NextResponse.json({ error: message }, { status: 502 });
    }

    const { data: updated } = await supabase
      .from("payment_requests")
      .update({
        checkout_request_id: stkResult.CheckoutRequestID ?? null,
        merchant_request_id: stkResult.MerchantRequestID ?? null,
      })
      .eq("id", pending.id)
      .select("*")
      .single();

    const response: StkInitResponse = {
      id: updated?.id ?? pending.id,
      status: updated?.status ?? "pending",
      amountKes,
      phone,
      checkoutRequestId: stkResult.CheckoutRequestID ?? null,
      customerMessage:
        stkResult.CustomerMessage ??
        "Check the parent's phone for the M-Pesa prompt.",
    };
    return NextResponse.json(response);
  } catch (cause) {
    const message =
      cause instanceof Error ? cause.message : "Daraja request failed.";
    await supabase
      .from("payment_requests")
      .update({ status: "failed", result_desc: message })
      .eq("id", pending.id);
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
