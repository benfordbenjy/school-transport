import type { SupabaseClient } from "@supabase/supabase-js";
import type { SmsKind } from "@/types";
import type { Database, SmsLogRow } from "@/types/database";
import { formatKes } from "@/lib/format";
import { normalizeKenyanPhone } from "@/lib/phone";
import {
  DEFAULT_SMS_LIMIT,
  buildSmsUsage,
  startOfUtcMonth,
  type SmsUsageSummary,
} from "@/lib/sms-usage";
import {
  getOperatorSubscriptionState,
  isSubscriptionActive,
} from "@/lib/subscription";

export type HashbackMode = "sandbox" | "live";

export interface HashbackConfig {
  apiKey: string;
  endpoint: string;
  senderId: string | null;
  mode: HashbackMode;
}

export interface HashbackBalance {
  balanceKes: number;
  rateKes: number;
  units: number;
}

export interface SmsProviderReadiness {
  ready: boolean;
  code:
    | "NO_SMS_PROVIDER"
    | "SMS_QUOTA_EXCEEDED"
    | "INSUFFICIENT_SMS_CREDITS"
    | "SUBSCRIPTION_INACTIVE"
    | null;
  message: string;
  used?: number;
  limit?: number;
  remaining?: number;
  balanceKes?: number;
}

export interface HashbackSendInput {
  operatorId: string;
  parentId: string | null;
  childId?: string | null;
  paymentId?: string | null;
  kind: SmsKind;
  to: string;
  message: string;
  senderId?: string | null;
}

export interface HashbackSendResult {
  success: boolean;
  sent: boolean;
  status:
    | SmsLogRow["status"]
    | "simulated_sandbox";
  code:
    | "NO_SMS_PROVIDER"
    | "SMS_QUOTA_EXCEEDED"
    | "INSUFFICIENT_SMS_CREDITS"
    | "SUBSCRIPTION_INACTIVE"
    | null;
  errorCode: string | null;
  errorReason: string | null;
  providerMessageId: string | null;
  logId: string | null;
  mode: HashbackMode | "simulated_sandbox";
  to: string;
  used?: number;
  limit?: number;
  remaining?: number;
}

export interface HashbackSendResponse {
  success?: boolean;
  id?: string;
  to?: string;
  sender_id?: string;
  status?: string;
  units?: number;
  cost?: number;
  balance?: number;
  error?: { code?: string | number; message?: string } | string;
  code?: string | number;
  message?: string;
}

interface HashbackBalanceResponse {
  balance?: number;
  rate?: number;
  units?: number;
  success?: boolean;
  message?: string;
}

const DEFAULT_ENDPOINT = "https://api.hashback.co.ke/";

function endpointUrl(endpoint: string, path: string): string {
  const base = endpoint.endsWith("/") ? endpoint : `${endpoint}/`;
  return new URL(path, base).toString();
}

export { endpointUrl, extractProviderError };

function extractProviderError(
  payload: HashbackSendResponse | null,
  statusCode: number,
): { message: string; code: string | number | null } {
  const rawError = payload?.error;
  let message: string | null = null;
  let code: string | number | null = null;
  if (typeof rawError === "object" && rawError !== null) {
    message = rawError.message ?? null;
    code = rawError.code ?? null;
  } else if (typeof rawError === "string") {
    message = rawError;
  }
  return {
    message: message ?? payload?.message ?? `HashBack send failed (${statusCode}).`,
    code: code ?? payload?.code ?? null,
  };
}

/**
 * Direct HashSMS send used by the retry flow. Returns a normalized outcome
 * without writing to sms_logs (the caller updates the existing log row).
 */
export async function rawSendHashSms(
  apiKey: string,
  endpoint: string,
  senderId: string | null,
  to: string,
  message: string,
): Promise<{
  sent: boolean;
  status: "sent" | "queued" | "delivered" | "failed";
  code: string | null;
  errorCode: string | null;
  errorReason: string | null;
  providerMessageId: string | null;
}> {
  let status: "sent" | "queued" | "delivered" | "failed" = "failed";
  let code: string | null = null;
  let errorCode: string | null = null;
  let errorReason: string | null = null;
  let providerMessageId: string | null = null;

  try {
    const response = await fetch(endpointUrl(endpoint, "sms/send"), {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        to,
        message,
        ...(senderId ? { sender_id: senderId } : {}),
      }),
    });

    const payload = (await response.json().catch(() => ({}))) as
      | HashbackSendResponse
      | null;

    if (response.ok && payload?.success === true) {
      status =
        payload.status === "delivered"
          ? "delivered"
          : payload.status === "queued"
            ? "queued"
            : payload.status === "failed"
              ? "failed"
              : "sent";
      providerMessageId = payload.id ?? null;
    } else {
      const { message: providerMessage, code: providerCode } =
        extractProviderError(payload, response.status);

      if (response.status === 401 || response.status === 403) {
        code = "NO_SMS_PROVIDER";
        errorCode = "NO_SMS_PROVIDER";
        errorReason = providerMessage ?? "Invalid or missing SMS API key.";
      } else if (
        response.status === 402 ||
        String(providerCode).toUpperCase() === "INSUFFICIENT_FUNDS"
      ) {
        code = "INSUFFICIENT_SMS_CREDITS";
        errorCode = "INSUFFICIENT_SMS_CREDITS";
        errorReason =
          providerMessage ?? "SMS provider account has insufficient credits.";
      } else if (response.status === 429) {
        errorCode = "RATE_LIMITED";
        errorReason = providerMessage ?? "Rate limited by SMS provider.";
      } else {
        errorCode = "SEND_FAILED";
        errorReason = providerMessage;
      }
      status = "failed";
    }
  } catch (cause) {
    status = "failed";
    errorReason =
      cause instanceof Error ? cause.message : "HashBack request failed.";
    errorCode = "SEND_ERROR";
  }

  return {
    sent: status === "sent" || status === "queued" || status === "delivered",
    status,
    code,
    errorCode,
    errorReason,
    providerMessageId,
  };
}

export function getHashbackConfig(): HashbackConfig {
  const smsProviderEnabled = process.env.SMS_PROVIDER_ENABLED === "true";
  const smsMode =
    process.env.HASHBACK_SMS_MODE ?? process.env.HASHBACK_MODE ?? "sandbox";
  const mode: HashbackMode =
    smsProviderEnabled && smsMode === "live" ? "live" : "sandbox";
  const apiKey = process.env.HASHBACK_API_KEY?.trim() ?? "";
  if (mode === "live" && !apiKey) {
    throw new Error("HASHBACK_API_KEY is required when HASHBACK_SMS_MODE=live.");
  }
  const endpoint =
    process.env.HASHBACK_SMS_ENDPOINT?.trim() || DEFAULT_ENDPOINT;
  const senderId = process.env.HASHBACK_SENDER_ID?.trim() || null;
  return { apiKey, endpoint, senderId, mode };
}

export function getHashbackConfigSafe(): HashbackConfig | null {
  try {
    return getHashbackConfig();
  } catch {
    return null;
  }
}

export async function getHashbackBalance(): Promise<HashbackBalance> {
  const config = getHashbackConfig();
  if (!config.apiKey) {
    throw new Error("HASHBACK_API_KEY is not set.");
  }
  const response = await fetch(endpointUrl(config.endpoint, "sms/balance"), {
    headers: { Authorization: `Bearer ${config.apiKey}` },
    cache: "no-store",
  });

  if (!response.ok) {
    throw new Error(`HashBack balance check failed (${response.status}).`);
  }

  const payload = (await response.json()) as HashbackBalanceResponse;
  return {
    balanceKes: payload.balance ?? 0,
    rateKes: payload.rate ?? 0,
    units: payload.units ?? 0,
  };
}

/**
 * Fail-closed readiness check. Returns ready:true only when a real live SMS
 * provider is connected, the operator subscription is active, monthly quota is
 * not exhausted (counting only queued/sent/delivered), and the provider
 * balance is verified sufficient.
 */
export async function getSmsProviderReadiness(
  supabase: SupabaseClient<Database>,
  operatorId: string,
): Promise<SmsProviderReadiness> {
  const config = getHashbackConfigSafe();
  if (!config || config.mode !== "live" || !config.apiKey) {
    return {
      ready: false,
      code: "NO_SMS_PROVIDER",
      message:
        "No active SMS provider or API key is connected. Set SMS_PROVIDER_ENABLED=true, HASHBACK_SMS_MODE=live and HASHBACK_API_KEY.",
    };
  }

  const { data: subscriptionRow } = await supabase
    .from("operators")
    .select(
      "subscription_status, billing_cycle, subscription_expires_at, trial_ends_at",
    )
    .eq("id", operatorId)
    .maybeSingle();
  if (subscriptionRow) {
    const subscription = getOperatorSubscriptionState(subscriptionRow);
    if (!isSubscriptionActive(subscription)) {
      return {
        ready: false,
        code: "SUBSCRIPTION_INACTIVE",
        message: subscription.isExpired
          ? "Your subscription has expired."
          : "Your account is not active.",
      };
    }
  }

  const usage = await getOperatorMonthlySmsUsage(supabase, operatorId);
  if (usage.used >= usage.limit) {
    return {
      ready: false,
      code: "SMS_QUOTA_EXCEEDED",
      message: `Monthly SMS limit reached (${usage.used}/${usage.limit}).`,
      used: usage.used,
      limit: usage.limit,
      remaining: 0,
    };
  }

  let balance: HashbackBalance;
  try {
    balance = await getHashbackBalance();
  } catch {
    return {
      ready: false,
      code: "INSUFFICIENT_SMS_CREDITS",
      message: "Could not verify SMS provider credit balance.",
    };
  }
  if (balance.balanceKes <= 0) {
    return {
      ready: false,
      code: "INSUFFICIENT_SMS_CREDITS",
      message: "SMS provider account has no active credits.",
      balanceKes: balance.balanceKes,
    };
  }

  return {
    ready: true,
    code: null,
    message: "SMS provider ready.",
    used: usage.used,
    limit: usage.limit,
    remaining: usage.remaining,
    balanceKes: balance.balanceKes,
  };
}

export async function sendHashbackSms(
  supabase: SupabaseClient<Database>,
  input: HashbackSendInput,
): Promise<HashbackSendResult> {
  const config = getHashbackConfigSafe();
  const to = normalizeKenyanPhone(input.to);
  const senderId = input.senderId?.trim() || (config?.senderId ?? null);

  // Simulated developer sandbox — never call the real provider, never claim sent.
  // Still persist a real sms_logs row (status "queued") so the click is never
  // dropped silently and is visible on the SMS Logs page.
  if (!config || config.mode !== "live") {
    const { data, error: logError } = await supabase
      .from("sms_logs")
      .insert({
        operator_id: input.operatorId,
        parent_id: input.parentId,
        child_id: input.childId ?? null,
        payment_id: input.paymentId ?? null,
        kind: input.kind,
        to_phone: to,
        message: input.message,
        status: "queued",
        error_code: null,
        error_reason: "Developer sandbox mode — queued, no real SMS sent.",
        provider_message_id: null,
        retry_count: 0,
        last_attempt_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .select("id")
      .single();

    if (logError || !data) {
      throw new Error(
        `SMS log could not be saved: ${logError?.message ?? "unknown error"}`,
      );
    }

    console.info("[hashback:simulated_sandbox] SMS payload", {
      to,
      senderId,
      message: input.message,
    });
    return {
      success: true,
      sent: false,
      status: "queued",
      code: null,
      errorCode: null,
      errorReason: "Developer sandbox mode — queued, no real SMS sent.",
      providerMessageId: null,
      logId: data.id,
      mode: "simulated_sandbox",
      to,
    };
  }

  // Live mode — fail-closed readiness before any provider call.
  const readiness = await getSmsProviderReadiness(supabase, input.operatorId);
  if (!readiness.ready) {
    const dbStatus =
      readiness.code === "SMS_QUOTA_EXCEEDED"
        ? "blocked_quota"
        : readiness.code === "INSUFFICIENT_SMS_CREDITS"
          ? "blocked_no_credits"
          : "blocked_no_provider";
    const { data, error: logError } = await supabase
      .from("sms_logs")
      .insert({
        operator_id: input.operatorId,
        parent_id: input.parentId,
        child_id: input.childId ?? null,
        payment_id: input.paymentId ?? null,
        kind: input.kind,
        to_phone: to,
        message: input.message,
        status: dbStatus,
        error_code: readiness.code ?? null,
        error_reason: readiness.message,
        provider_message_id: null,
        retry_count: 0,
        last_attempt_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .select("id")
      .single();

    if (logError || !data) {
      throw new Error(
        `SMS log could not be saved: ${logError?.message ?? "unknown error"}`,
      );
    }

    return {
      success: true,
      sent: false,
      status: dbStatus,
      code: readiness.code,
      errorCode: readiness.code ?? null,
      errorReason: readiness.message,
      providerMessageId: null,
      logId: data.id,
      mode: "live",
      to,
      used: readiness.used,
      limit: readiness.limit,
      remaining: readiness.remaining,
    };
  }

  // Real HashSMS send: POST https://api.hashback.co.ke/sms/send
  // Auth: Authorization: Bearer <API_KEY>
  let status: SmsLogRow["status"] = "failed";
  let providerMessageId: string | null = null;
  let error: string | null = null;
  let errorCode: string | null = null;
  let errorReason: string | null = null;
  let code:
    | "NO_SMS_PROVIDER"
    | "SMS_QUOTA_EXCEEDED"
    | "INSUFFICIENT_SMS_CREDITS"
    | "SUBSCRIPTION_INACTIVE"
    | null = null;

  try {
    const response = await fetch(endpointUrl(config.endpoint, "sms/send"), {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        to,
        message: input.message,
        ...(senderId ? { sender_id: senderId } : {}),
      }),
    });

    const payload = (await response.json().catch(() => ({}))) as
      | HashbackSendResponse
      | null;

    if (response.ok && payload?.success === true) {
      // HashBack charges when queued — a 201 means accepted for delivery.
      status =
        payload.status === "delivered"
          ? "delivered"
          : payload.status === "queued"
            ? "queued"
            : payload.status === "failed"
              ? "failed"
              : "sent";
      providerMessageId = payload.id ?? null;
    } else {
      const { message: providerMessage, code: providerCode } =
        extractProviderError(payload, response.status);

      if (response.status === 401 || response.status === 403) {
        code = "NO_SMS_PROVIDER";
        errorCode = "NO_SMS_PROVIDER";
        errorReason = providerMessage ?? "Invalid or missing SMS API key.";
      } else if (
        response.status === 402 ||
        String(providerCode).toUpperCase() === "INSUFFICIENT_FUNDS"
      ) {
        code = "INSUFFICIENT_SMS_CREDITS";
        errorCode = "INSUFFICIENT_SMS_CREDITS";
        errorReason =
          providerMessage ?? "SMS provider account has insufficient credits.";
      } else if (response.status === 429) {
        errorCode = "RATE_LIMITED";
        errorReason = providerMessage ?? "Rate limited by SMS provider.";
      } else {
        errorCode = "SEND_FAILED";
        errorReason = providerMessage;
      }
      error = errorReason;
      status = "failed";
    }
  } catch (cause) {
    status = "failed";
    error = cause instanceof Error ? cause.message : "HashBack request failed.";
    errorReason = error;
    errorCode = "SEND_ERROR";
  }

  const { data, error: logError } = await supabase
    .from("sms_logs")
    .insert({
      operator_id: input.operatorId,
      parent_id: input.parentId,
      child_id: input.childId ?? null,
      payment_id: input.paymentId ?? null,
      kind: input.kind,
      to_phone: to,
      message: input.message,
      status,
      error_code: errorCode,
      error_reason: errorReason ?? error,
      provider_message_id: providerMessageId,
      retry_count: 0,
      last_attempt_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
    })
    .select("id")
    .single();

  if (logError || !data) {
    throw new Error(
      `SMS log could not be saved: ${logError?.message ?? "unknown error"}`,
    );
  }

  const sent =
    status === "sent" || status === "queued" || status === "delivered";
  const usage = await getOperatorMonthlySmsUsage(supabase, input.operatorId);

  return {
    success: true,
    sent,
    status,
    code,
    errorCode,
    errorReason: errorReason ?? error,
    providerMessageId,
    logId: data.id,
    mode: "live",
    to,
    used: usage.used,
    limit: usage.limit,
    remaining: usage.remaining,
  };
}

export interface PaymentReceiptInput {
  operatorId: string;
  parentId: string;
  childId: string;
  paymentId: string;
  toPhone: string;
  childName: string;
  amountKes: number;
  receiptCode: string | null;
  remainingBalanceKes: number;
  businessName: string;
  senderId?: string | null;
}

export async function sendPaymentReceipt(
  supabase: SupabaseClient<Database>,
  input: PaymentReceiptInput,
): Promise<HashbackSendResult> {
  const receipt = input.receiptCode
    ? ` M-Pesa receipt ${input.receiptCode}.`
    : "";
  const message = `Payment received: ${formatKes(input.amountKes)} for ${input.childName}.${receipt} Balance ${formatKes(input.remainingBalanceKes)}. Asante, ${input.businessName}.`;

  return sendHashbackSms(supabase, {
    operatorId: input.operatorId,
    parentId: input.parentId,
    childId: input.childId,
    paymentId: input.paymentId,
    kind: "payment_receipt",
    to: input.toPhone,
    message,
    senderId: input.senderId,
  });
}

export async function getOperatorMonthlySmsUsage(
  client: SupabaseClient<Database>,
  operatorId: string,
): Promise<SmsUsageSummary> {
  const periodStart = startOfUtcMonth();
  const [countResult, operatorResult] = await Promise.all([
    client
      .from("sms_logs")
      .select("id", { count: "exact", head: true })
      .eq("operator_id", operatorId)
      .gte("created_at", periodStart)
      // Only messages actually queued/sent/delivered consume quota — never
      // failed or blocked rows.
      .in("status", ["queued", "sent", "delivered"]),
    client
      .from("operators")
      .select("plan_id")
      .eq("id", operatorId)
      .maybeSingle(),
  ]);

  let limit = DEFAULT_SMS_LIMIT;
  const planId = operatorResult.data?.plan_id ?? null;
  if (planId) {
    const { data: plan } = await client
      .from("subscription_plans")
      .select("monthly_sms_limit")
      .eq("id", planId)
      .maybeSingle();
    if (plan) limit = plan.monthly_sms_limit;
  }

  return buildSmsUsage(countResult.count ?? 0, limit);
}
