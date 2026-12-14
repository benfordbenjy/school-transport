import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import type { RegisterCallbacksResult } from "@/lib/mpesa";

interface RegisterBody {
  paymentMethodId?: string;
}

interface DarajaTokenResponse {
  access_token?: string;
  errorMessage?: string;
  error_description?: string;
  error?: string;
}

function darajaBaseUrl(): string {
  return process.env.MPESA_ENVIRONMENT === "production"
    ? "https://api.safaricom.co.ke"
    : "https://sandbox.safaricom.co.ke";
}

function maskSecret(url: string): string {
  return url.replace(/key=[^&]+/, "key=***");
}

function cleanCredential(value: string): string {
  return value.replace(/\s+/g, "").replace(/^["']|["']$/g, "");
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const body = (await request.json().catch(() => ({}))) as RegisterBody;

  const { data: operator } = await supabase
    .from("operators")
    .select("*")
    .eq("auth_user_id", user.id)
    .maybeSingle();
  if (!operator) {
    return NextResponse.json(
      { error: "Operator profile not found." },
      { status: 404 },
    );
  }

  let methodQuery = supabase
    .from("payment_methods")
    .select("*")
    .eq("operator_id", operator.id);
  if (body.paymentMethodId) {
    methodQuery = methodQuery.eq("id", body.paymentMethodId);
  } else {
    methodQuery = methodQuery
      .eq("is_active", true)
      .order("is_default", { ascending: false })
      .limit(1);
  }
  const { data: methods, error: methodsError } = await methodQuery;
  if (methodsError) {
    return NextResponse.json({ error: methodsError.message }, { status: 500 });
  }
  const method = methods?.[0];
  if (!method) {
    return NextResponse.json(
      { error: "No saved payment method found." },
      { status: 404 },
    );
  }
  if (!method.daraja_consumer_key || !method.daraja_consumer_secret) {
    return NextResponse.json(
      {
        error:
          "This payment method has no Daraja consumer key/secret yet. Add them first.",
      },
      { status: 400 },
    );
  }

  const callbackSecret = process.env.MPESA_CALLBACK_SECRET;
  if (!callbackSecret) {
    return NextResponse.json(
      {
        error:
          "Set MPESA_CALLBACK_SECRET in Vercel before registering callback URLs.",
      },
      { status: 400 },
    );
  }

  const origin = new URL(request.url).origin;
  const key = `?key=${encodeURIComponent(callbackSecret)}`;
  const confirmationUrl = `${origin}/api/mpesa/c2b-confirmation${key}`;
  const validationUrl = confirmationUrl;
  const shortcode =
    method.kind === "paybill"
      ? (method.paybill_number ?? "")
      : (method.store_shortcode ?? method.till_number ?? "");
  if (!shortcode) {
    return NextResponse.json(
      { error: "The payment method is missing a shortcode." },
      { status: 400 },
    );
  }

  const base = darajaBaseUrl();
  const environment =
    process.env.MPESA_ENVIRONMENT === "production" ? "production" : "sandbox";
  const credentials = Buffer.from(
    `${cleanCredential(method.daraja_consumer_key)}:${cleanCredential(method.daraja_consumer_secret)}`,
  ).toString("base64");

  try {
    const tokenResponse = await fetch(
      `${base}/oauth/v1/generate?grant_type=client_credentials`,
      {
        headers: { Authorization: `Basic ${credentials}` },
        cache: "no-store",
        signal: AbortSignal.timeout(15000),
      },
    );
    const tokenText = await tokenResponse.text();
    let tokenPayload: DarajaTokenResponse | null = null;
    try {
      tokenPayload = JSON.parse(tokenText) as DarajaTokenResponse;
    } catch {
      tokenPayload = null;
    }
    if (!tokenResponse.ok || !tokenPayload?.access_token) {
      const detail =
        tokenPayload?.errorMessage ??
        tokenPayload?.error_description ??
        tokenPayload?.error ??
        (tokenText ? tokenText.slice(0, 180) : "");
      return NextResponse.json(
        {
          error: `Daraja token request failed (${tokenResponse.status}) in ${environment} mode.${
            detail ? ` Safaricom said: ${detail}` : ""
          } Check that the consumer key/secret belong to the same environment (${environment}) and were copied exactly.`,
        },
        { status: 502 },
      );
    }

    const accessToken = tokenPayload.access_token.trim();
    const registerPaths = [
      "/mpesa/c2b/v2/registerurl",
      "/mpesa/c2b/v1/registerurl",
    ];

    let endpoint = registerPaths[0];
    let registerStatus = 0;
    let registerOk = false;
    let registerPayload: Record<string, unknown> | null = null;

    for (const path of registerPaths) {
      endpoint = path;
      const registerResponse = await fetch(`${base}${path}`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          ShortCode: shortcode,
          ResponseType: "Completed",
          ConfirmationURL: confirmationUrl,
          ValidationURL: validationUrl,
        }),
        cache: "no-store",
        signal: AbortSignal.timeout(15000),
      });
      registerStatus = registerResponse.status;
      registerOk = registerResponse.ok;
      registerPayload = (await registerResponse
        .json()
        .catch(() => null)) as Record<string, unknown> | null;
      if (registerOk) break;
    }

    const result: RegisterCallbacksResult = {
      ok: registerOk,
      environment,
      endpoint,
      shortcode,
      confirmationUrl: maskSecret(confirmationUrl),
      validationUrl: maskSecret(validationUrl),
      response: registerPayload,
      error: registerOk ? null : `Daraja returned ${registerStatus}.`,
    };
    return NextResponse.json(result);
  } catch (cause) {
    return NextResponse.json(
      {
        error:
          cause instanceof Error
            ? cause.message
            : "Could not reach Daraja.",
      },
      { status: 502 },
    );
  }
}
