import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/types/database";

export type ReminderStatus =
  | "idle"
  | "queued"
  | "sent"
  | "delivered"
  | "failed"
  | "blocked_no_provider"
  | "blocked_quota"
  | "blocked_no_credits";

export type ReminderStatusDetail = {
  status: ReminderStatus;
  errorReason?: string | null;
  errorCode?: string | null;
  logId?: string;
  createdAt?: string | null;
};

export async function getLatestReminderStatusByChild(
  supabase: SupabaseClient<Database>,
  operatorId: string,
  childIds: string[],
): Promise<Map<string, ReminderStatusDetail>> {
  if (childIds.length === 0) return new Map();

  const { data: logs, error } = await supabase
    .from("sms_logs")
    .select(
      "id, child_id, status, error_reason, error_code, created_at, operator_id",
    )
    .eq("operator_id", operatorId)
    .eq("kind", "overdue_reminder")
    .in("child_id", childIds);

  if (error) {
        // Log error clearly on server; fall back to empty map so /dashboard never crashes
        console.error(
          "[getLatestReminderStatusByChild] Supabase error:",
          error.code,
          error.message,
        );
        return new Map();
      }

  // Group by child_id, find most recent per child
  const byChild = new Map<string, ReminderStatusDetail[]>();
  if (logs) {
    for (const log of logs) {
      const existing = byChild.get(log.child_id ?? "") ?? [];
      existing.push({
        status: log.status as ReminderStatus,
        errorReason: log.error_reason ?? null,
        errorCode: log.error_code ?? null,
        logId: log.id,
        createdAt: log.created_at ?? null,
      });
      byChild.set(log.child_id ?? "", existing);
    }
  }

  const result = new Map<string, ReminderStatusDetail>();
  for (const [childId, childLogs] of byChild) {
    // Assume logs are already ordered by created_at desc from the DB query
    // Take the first entry as the most recent
    const latest = childLogs[0];

    // Priority rules for determining button state:
    // 1. If ANY row has status 'queued', return 'queued' (persists until operator changes it)
    const hasQueued = childLogs.some((l) => l.status === "queued");
    if (hasQueued) {
      result.set(childId, {
        status: "queued",
        errorReason: latest.errorReason,
        errorCode: latest.errorCode,
        logId: latest.logId,
        createdAt: latest.createdAt,
      });
      continue;
    }

    // 2. Otherwise, use the most recent row's status
    const statusMap: Record<string, ReminderStatus> = {
      failed: "failed",
      "blocked_no_provider": "blocked_no_provider",
      "blocked_quota": "blocked_quota",
      "blocked_no_credits": "blocked_no_credits",
      sent: "sent",
      delivered: "delivered",
      idle: "idle",
    };

    result.set(childId, {
      status: statusMap[latest.status] ?? "idle",
      errorReason: latest.errorReason,
      errorCode: latest.errorCode,
      logId: latest.logId,
      createdAt: latest.createdAt,
    });
  }

  return result;
}