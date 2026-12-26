import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import {
  getSmsProviderReadiness,
  getOperatorMonthlySmsUsage,
  rawSendHashSms,
} from "@/lib/hashback";
import { normalizeKenyanPhone } from "@/lib/phone";

interface RetryBody {
  smsLogIds?: string[];
}

interface RetryResultItem {
  smsLogId: string;
  toPhone: string;
  status: "sent" | "failed" | "blocked";
  sent: boolean;
  code: string | null;
  errorReason: string | null;
  retryCount: number;
}

function eligibleForRetry(status: string | null): boolean {
  return !["sent", "delivered", "queued"].includes(status ?? "");
}

function blockedStatusFor(
  code: string | null,
): "blocked_no_provider" | "blocked_quota" | "blocked_no_credits" {
  if (code === "SMS_QUOTA_EXCEEDED") return "blocked_quota";
  if (code === "INSUFFICIENT_SMS_CREDITS") return "blocked_no_credits";
  return "blocked_no_provider";
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const { data: operator } = await supabase
    .from("operators")
    .select("id, sender_id")
    .eq("auth_user_id", user.id)
    .maybeSingle();
  if (!operator) {
    return NextResponse.json(
      { error: "Operator profile not found." },
      { status: 404 },
    );
  }
  const operatorId = operator.id;

  const body = (await request.json().catch(() => ({}))) as RetryBody;
  const smsLogIds: string[] = Array.isArray(body.smsLogIds)
    ? body.smsLogIds.filter((id): id is string => typeof id === "string")
    : [];
  if (smsLogIds.length === 0) {
    return NextResponse.json(
      { error: "smsLogIds array is required." },
      { status: 400 },
    );
  }

  const { data: logs, error: logsError } = await supabase
    .from("sms_logs")
    .select(
      "id, to_phone, message, kind, parent_id, child_id, payment_id, status, retry_count",
    )
    .eq("operator_id", operatorId)
    .in("id", smsLogIds);
  if (logsError) {
    return NextResponse.json(
      { error: "Could not load SMS logs." },
      { status: 500 },
    );
  }

  const allLogs = logs ?? [];
  const eligible = allLogs.filter((log) => eligibleForRetry(log.status));

  // Fail-closed readiness before any provider call.
  const readiness = await getSmsProviderReadiness(supabase, operatorId);

  let succeeded = 0;
  let failed = 0;
  let blocked = 0;
  let stoppedReason: string | null = null;
  const results: RetryResultItem[] = [];

  // If the provider is not ready at all, block every eligible row without
  // touching the provider and return early.
  if (!readiness.ready) {
    const dbStatus = blockedStatusFor(readiness.code);
    for (const log of eligible) {
      const nextRetry = Number(log.retry_count ?? 0) + 1;
      await supabase
        .from("sms_logs")
        .update({
          status: dbStatus,
          error_code: readiness.code ?? null,
          error_reason: readiness.message,
          retry_count: nextRetry,
          last_attempt_at: new Date().toISOString(),
        })
        .eq("id", log.id);
      blocked += 1;
      results.push({
        smsLogId: log.id,
        toPhone: log.to_phone,
        status: "blocked",
        sent: false,
        code: readiness.code,
        errorReason: readiness.message,
        retryCount: nextRetry,
      });
    }
    return NextResponse.json({
      succeeded: 0,
      failed: 0,
      blocked,
      stoppedReason: readiness.message,
      results,
    });
  }

  for (const log of eligible) {
    // Re-check quota before each send so we stop cleanly mid-batch.
    const usage = await getOperatorMonthlySmsUsage(supabase, operatorId);
    if (usage.used >= usage.limit) {
      stoppedReason = "Monthly SMS quota exhausted partway through the batch.";
      const nextRetry = Number(log.retry_count ?? 0) + 1;
      await supabase
        .from("sms_logs")
        .update({
          status: "blocked_quota",
          error_code: "SMS_QUOTA_EXCEEDED",
          error_reason: stoppedReason,
          retry_count: nextRetry,
          last_attempt_at: new Date().toISOString(),
        })
        .eq("id", log.id);
      blocked += 1;
      results.push({
        smsLogId: log.id,
        toPhone: log.to_phone,
        status: "blocked",
        sent: false,
        code: "SMS_QUOTA_EXCEEDED",
        errorReason: stoppedReason,
        retryCount: nextRetry,
      });
      break;
    }

    const to = normalizeKenyanPhone(log.to_phone);
    const sendResult = await rawSendHashSms(
      process.env.HASHBACK_API_KEY?.trim() ?? "",
      process.env.HASHBACK_SMS_ENDPOINT?.trim() ||
        "https://api.hashback.co.ke/",
      process.env.HASHBACK_SENDER_ID?.trim() ?? operator.sender_id ?? null,
      to,
      log.message,
    );
    const nextRetry = Number(log.retry_count ?? 0) + 1;

    if (sendResult.sent) {
      succeeded += 1;
      await supabase
        .from("sms_logs")
        .update({
          status: sendResult.status,
          provider_message_id: sendResult.providerMessageId,
          error_code: null,
          error_reason: null,
          retry_count: nextRetry,
          last_attempt_at: new Date().toISOString(),
        })
        .eq("id", log.id);
      results.push({
        smsLogId: log.id,
        toPhone: log.to_phone,
        status: "sent",
        sent: true,
        code: null,
        errorReason: null,
        retryCount: nextRetry,
      });
    } else if (sendResult.code === "SMS_QUOTA_EXCEEDED") {
      stoppedReason = "Monthly SMS quota exhausted partway through the batch.";
      blocked += 1;
      await supabase
        .from("sms_logs")
        .update({
          status: "blocked_quota",
          error_code: "SMS_QUOTA_EXCEEDED",
          error_reason: sendResult.errorReason ?? stoppedReason,
          retry_count: nextRetry,
          last_attempt_at: new Date().toISOString(),
        })
        .eq("id", log.id);
      results.push({
        smsLogId: log.id,
        toPhone: log.to_phone,
        status: "blocked",
        sent: false,
        code: "SMS_QUOTA_EXCEEDED",
        errorReason: sendResult.errorReason ?? stoppedReason,
        retryCount: nextRetry,
      });
      break;
    } else if (sendResult.code === "INSUFFICIENT_SMS_CREDITS") {
      stoppedReason = "SMS provider credits exhausted partway through the batch.";
      blocked += 1;
      await supabase
        .from("sms_logs")
        .update({
          status: "blocked_no_credits",
          error_code: "INSUFFICIENT_SMS_CREDITS",
          error_reason: sendResult.errorReason ?? stoppedReason,
          retry_count: nextRetry,
          last_attempt_at: new Date().toISOString(),
        })
        .eq("id", log.id);
      results.push({
        smsLogId: log.id,
        toPhone: log.to_phone,
        status: "blocked",
        sent: false,
        code: "INSUFFICIENT_SMS_CREDITS",
        errorReason: sendResult.errorReason ?? stoppedReason,
        retryCount: nextRetry,
      });
      break;
    } else {
      failed += 1;
      const reason =
        sendResult.errorReason ??
        sendResult.errorCode ??
        "Send failed.";
      await supabase
        .from("sms_logs")
        .update({
          status: "failed",
          error_code: sendResult.errorCode ?? "SEND_FAILED",
          error_reason: reason,
          retry_count: nextRetry,
          last_attempt_at: new Date().toISOString(),
        })
        .eq("id", log.id);
      results.push({
        smsLogId: log.id,
        toPhone: log.to_phone,
        status: "failed",
        sent: false,
        code: sendResult.errorCode ?? "SEND_FAILED",
        errorReason: reason,
        retryCount: nextRetry,
      });
    }
  }

  return NextResponse.json({
    succeeded,
    failed,
    blocked,
    stoppedReason,
    results,
  });
}
