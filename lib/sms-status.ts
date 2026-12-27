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
  logId?: string | null;
  createdAt?: string | null;
};

export type ReminderStatuses = Record<string, ReminderStatusDetail>;

export async function getLatestReminderStatusByChild(
  supabase: SupabaseClient<Database>,
  operatorId: string,
  childIds: string[],
): Promise<ReminderStatuses> {
  if (childIds.length === 0) return {} as ReminderStatuses;

  const { data: logs, error } = await supabase
    .from("sms_logs")
    .select(
      "id, child_id, status, error_reason, error_code, created_at, operator_id",
    )
    .eq("operator_id", operatorId)
    .eq("kind", "overdue_reminder")
    .in("child_id", childIds);

  if (error) {
    // Log error clearly on server; fall back to empty object so /dashboard never crashes
    console.error(
      "[getLatestReminderStatusByChild] Supabase error:",
      error.code,
      error.message,
    );
    return {} as ReminderStatuses;
  }

  // Build plain object indexed by child_id (JSON-safe, survives Server->Client serialization)
  // Priority rules (applied in order, first match wins):
  // 1. If ANY row has status 'queued', use that (persists until operator changes it)
  // 2. Otherwise, use the most recent row's status (by created_at desc)
  const result: ReminderStatuses = {};

  // First pass: check for 'queued' status per child
  const queuedChildIds = new Set<string>();
  if (logs) {
    for (const log of logs) {
      if (log.status === "queued") {
        queuedChildIds.add(log.child_id ?? "");
      }
    }
  }

  // Assign 'queued' status to any child that has a queued log
  for (const childId of queuedChildIds) {
    result[childId] = {
      status: "queued",
      errorReason: null,
      errorCode: null,
      logId: null,
      createdAt: null,
    };
  }

  // Second pass: for children NOT already marked 'queued', assign the most recent status
  const mostRecent: Record<string, ReminderStatusDetail> = {};
  if (logs) {
    for (const log of logs) {
      const childId = log.child_id ?? "";
      // Skip if already marked queued
      if (queuedChildIds.has(childId)) continue;
      // Keep the most recent (by created_at)
      const existingCreatedAt = mostRecent[childId]?.createdAt;
      if (!existingCreatedAt || (log.created_at && log.created_at > existingCreatedAt)) {
        mostRecent[childId] = {
          status: log.status as ReminderStatus,
          errorReason: log.error_reason ?? null,
          errorCode: log.error_code ?? null,
          logId: log.id,
          createdAt: log.created_at ?? null,
        };
      }
    }
  }

  // Merge into result (non-queued entries only where result doesn't already have one)
  for (const [childId, detail] of Object.entries(mostRecent)) {
    if (!result[childId]) {
      result[childId] = detail;
    }
  }

  // Ensure all requested childIds have an entry (default to 'idle')
  for (const childId of childIds) {
    if (!result[childId]) {
      result[childId] = {
        status: "idle",
        errorReason: null,
        errorCode: null,
        logId: null,
        createdAt: null,
      };
    }
  }

  return result as ReminderStatuses;
}