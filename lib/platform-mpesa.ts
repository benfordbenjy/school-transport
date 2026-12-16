import { darajaTimestamp } from "@/lib/mpesa";

export interface PlatformMpesaConfig {
  consumerKey: string;
  consumerSecret: string;
  shortcode: string;
  till: string | null;
  passkey: string;
  baseUrl: string;
}

export function getPlatformMpesaConfig(): PlatformMpesaConfig {
  const consumerKey = process.env.DARAJA_CONSUMER_KEY?.trim();
  const consumerSecret = process.env.DARAJA_CONSUMER_SECRET?.trim();
  const shortcode = process.env.PLATFORM_MPESA_SHORTCODE?.trim();
  const passkey = process.env.PLATFORM_MPESA_PASSKEY?.trim();
  const till = process.env.PLATFORM_MPESA_TILL?.trim() || null;

  if (!consumerKey || !consumerSecret || !shortcode || !passkey) {
    throw new Error(
      "Platform M-Pesa is not configured. Set DARAJA_CONSUMER_KEY/SECRET and PLATFORM_MPESA_* in the environment.",
    );
  }

  return {
    consumerKey,
    consumerSecret,
    shortcode,
    till,
    passkey,
    baseUrl:
      process.env.MPESA_ENVIRONMENT === "production"
        ? "https://api.safaricom.co.ke"
        : "https://sandbox.safaricom.co.ke",
  };
}

interface DarajaTokenResponse {
  access_token?: string;
  errorMessage?: string;
}

interface DarajaStkResult {
  MerchantRequestID?: string;
  CheckoutRequestID?: string;
  ResponseCode?: string;
  ResponseDescription?: string;
  CustomerMessage?: string;
  errorMessage?: string;
}

export interface PlatformStkResult {
  merchantRequestId: string | null;
  checkoutRequestId: string | null;
  customerMessage: string;
}

export async function initiatePlatformStk(input: {
  phone: string;
  amountKes: number;
  accountReference: string;
  callbackUrl: string;
}): Promise<PlatformStkResult> {
  const config = getPlatformMpesaConfig();
  const timestamp = darajaTimestamp();
  const password = Buffer.from(
    `${config.shortcode}${config.passkey}${timestamp}`,
  ).toString("base64");

  const tokenResponse = await fetch(
    `${config.baseUrl}/oauth/v1/generate?grant_type=client_credentials`,
    {
      headers: {
        Authorization: `Basic ${Buffer.from(
          `${config.consumerKey}:${config.consumerSecret}`,
        ).toString("base64")}`,
      },
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
    },
  );
  const tokenPayload = (await tokenResponse
    .json()
    .catch(() => null)) as DarajaTokenResponse | null;
  if (!tokenResponse.ok || !tokenPayload?.access_token) {
    throw new Error(
      tokenPayload?.errorMessage ??
        `Daraja token request failed (${tokenResponse.status}).`,
    );
  }

  const stkResponse = await fetch(
    `${config.baseUrl}/mpesa/stkpush/v1/processrequest`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${tokenPayload.access_token.trim()}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        BusinessShortCode: config.shortcode,
        Password: password,
        Timestamp: timestamp,
        TransactionType: config.till
          ? "CustomerBuyGoodsOnline"
          : "CustomerPayBillOnline",
        Amount: Math.round(input.amountKes),
        PartyA: input.phone,
        PartyB: config.till ?? config.shortcode,
        PhoneNumber: input.phone,
        CallBackURL: input.callbackUrl,
        AccountReference: input.accountReference.slice(0, 12),
        TransactionDesc: "Subscription",
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(20000),
    },
  );
  const stkPayload = (await stkResponse
    .json()
    .catch(() => null)) as DarajaStkResult | null;

  if (!stkResponse.ok || stkPayload?.ResponseCode !== "0") {
    throw new Error(
      stkPayload?.errorMessage ??
        stkPayload?.ResponseDescription ??
        `Daraja rejected the payment request (${stkResponse.status}).`,
    );
  }

  return {
    merchantRequestId: stkPayload.MerchantRequestID ?? null,
    checkoutRequestId: stkPayload.CheckoutRequestID ?? null,
    customerMessage:
      stkPayload.CustomerMessage ??
      "Check your phone for the M-Pesa prompt.",
  };
}
