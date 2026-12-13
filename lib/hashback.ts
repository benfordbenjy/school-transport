import type { SupabaseClient } from "@supabase/supabase-js";
import type { SmsKind } from "@/types";
import type { Database, SmsLogRow } from "@/types/database";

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
  ok: boolean;
  mode: HashbackMode;
  to: string;
  status: SmsLogRow["status"];
  providerMessageId: string | null;
  error: string | null;
  logId: string;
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
  const apiKey = process.env.HASHBACK_API_KEY;
  if (!apiKey) {
    throw new Error("HASHBACK_API_KEY is not set.");
  }
  const endpoint =
    process.env.HASHBACK_SMS_ENDPOINT?.trim() || DEFAULT_ENDPOINT;
  const senderId = process.env.HASHBACK_SENDER_ID?.trim() || null;
  const mode: HashbackMode =
    process.env.HASHBACK_MODE === "live" ? "live" : "sandbox";
  return { apiKey, endpoint, senderId, mode };
}

function endpointUrl(endpoint: string, path: string): string {
  const base = endpoint.endsWith("/") ? endpoint : `${endpoint}/`;
  return new URL(path, base).toString();
}

export function normalizeKenyanPhone(phone: string): string {
  const digits = phone.replace(/\D/g, "");
  const normalized = digits.startsWith("254")
    ? digits
    : digits.startsWith("0")
      ? `254${digits.slice(1)}`
      : digits.length === 9
        ? `254${digits}`
        : digits;

  if (!/^254(7|1)\d{8}$/.test(normalized)) {
    throw new Error(`Invalid Kenyan phone number: ${phone}`);
  }
  return normalized;
}

export async function getHashbackBalance(): Promise<HashbackBalance> {
  const config = getHashbackConfig();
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

  let status: SmsLogRow["status"] = "queued";
  let providerMessageId: string | null = null;
  let error: string | null = null;

  if (config.mode === "sandbox") {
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
    ok: error === null,
    mode: config.mode,
    to,
    status,
    providerMessageId,
    error,
    logId: data.id,
  };
}
