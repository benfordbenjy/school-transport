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
  code?: "SMS_QUOTA_EXCEEDED" | "SUBSCRIPTION_INACTIVE";
  used?: number;
  limit?: number;
  remaining?: number;
  mode: HashbackMode;
  to: string;
  status: SmsLogRow["status"];
  providerMessageId: string | null;
  error: string | null;
  logId: string | null;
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
      .in("status", ["sent", "delivered"]),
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

interface HashbackSendResponse {
  success?: boolean;
  id?: string;
  to?: string;
  sender_id?: string;
  status?: string;
  units?: number;
  cost?: number;
  balance?: number;
  message?: string;
  code?: string;
}

interface HashbackBalanceResponse {
  balance?: number;
  rate?: number;
  units?: number;
  success?: boolean;
  message?: string;
}

const DEFAULT_ENDPOINT = "https://api.hashback.co.ke/";

export function getHashbackConfig(): HashbackConfig {
  const mode: HashbackMode =
    process.env.HASHBACK_MODE === "live" ? "live" : "sandbox";
  const apiKey = process.env.HASHBACK_API_KEY?.trim() ?? "";
  if (mode === "live" && !apiKey) {
    throw new Error("HASHBACK_API_KEY is required when HASHBACK_MODE=live.");
  }
  const endpoint =
    process.env.HASHBACK_SMS_ENDPOINT?.trim() || DEFAULT_ENDPOINT;
  const senderId = process.env.HASHBACK_SENDER_ID?.trim() || null;
  return { apiKey, endpoint, senderId, mode };
}

function endpointUrl(endpoint: string, path: string): string {
  const base = endpoint.endsWith("/") ? endpoint : `${endpoint}/`;
  return new URL(path, base).toString();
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

export async function sendHashbackSms(
  supabase: SupabaseClient<Database>,
  input: HashbackSendInput,
): Promise<HashbackSendResult> {
  const config = getHashbackConfig();
  const to = normalizeKenyanPhone(input.to);
  const senderId = input.senderId?.trim() || config.senderId;

  const { data: subscriptionRow } = await supabase
    .from("operators")
    .select(
      "subscription_status, billing_cycle, subscription_expires_at, trial_ends_at",
    )
    .eq("id", input.operatorId)
    .maybeSingle();
  if (subscriptionRow) {
    const subscription = getOperatorSubscriptionState(subscriptionRow);
    if (!isSubscriptionActive(subscription)) {
      return {
        success: false,
        code: "SUBSCRIPTION_INACTIVE",
        mode: config.mode,
        to,
        status: "failed",
        providerMessageId: null,
        error: subscription.isExpired
          ? "Your subscription has expired."
          : "Your account is not active.",
        logId: null,
      };
    }
  }

  const usage = await getOperatorMonthlySmsUsage(supabase, input.operatorId);
  if (usage.used >= usage.limit) {
    return {
      success: false,
      code: "SMS_QUOTA_EXCEEDED",
      used: usage.used,
      limit: usage.limit,
      remaining: 0,
      mode: config.mode,
      to,
      status: "failed",
      providerMessageId: null,
      error: `Monthly SMS limit reached (${usage.used}/${usage.limit}).`,
      logId: null,
    };
  }

  let status: SmsLogRow["status"] = "queued";
  let providerMessageId: string | null = null;
  let error: string | null = null;

  if (config.mode === "sandbox") {
    status = "sent";
    console.info("[hashback:sandbox] SMS payload", {
      to,
      senderId,
      message: input.message,
    });
  } else {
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
      const payload = (await response.json()) as HashbackSendResponse;

      if (!response.ok || payload.success === false) {
        status = "failed";
        error =
          payload.message ?? `HashBack send failed (${response.status}).`;
      } else {
        providerMessageId = payload.id ?? null;
        status =
          payload.status === "delivered"
            ? "delivered"
            : payload.status === "failed"
              ? "failed"
              : "sent";
      }
    } catch (cause) {
      status = "failed";
      error =
        cause instanceof Error ? cause.message : "HashBack request failed.";
    }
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
      provider_message_id: providerMessageId,
      error,
    })
    .select("id")
    .single();

  if (logError || !data) {
    throw new Error(
      `SMS log could not be saved: ${logError?.message ?? "unknown error"}`,
    );
  }

  return {
    success: error === null,
    mode: config.mode,
    to,
    status,
    providerMessageId,
    error,
    logId: data.id,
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
