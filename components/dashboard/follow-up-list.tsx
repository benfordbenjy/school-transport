"use client";

import { useEffect, useState } from "react";
import type { FollowUp } from "@/types";
import { formatKes } from "@/lib/format";
import { startOfNairobiDay } from "@/lib/reminder-templates";
import { getLatestReminderStatusByChild, type ReminderStatuses } from "@/lib/sms-status";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { PaymentStatusBadge } from "@/components/ui/payment-status-badge";
import { RemindButton } from "@/components/sms/RemindButton";
import { queueReminder } from "@/lib/reminders";

export function FollowUpList({
  items,
  operatorId,
}: {
  items: FollowUp[];
  operatorId: string | undefined;
}) {
  const [error, setError] = useState<string | null>(null);
  const [reminderStatus, setReminderStatus] = useState<ReminderStatuses>({});
  const [pendingReminders, setPendingReminders] = useState<Set<string>>(new Set());

  useEffect(() => {
    async function loadReminderStatuses() {
      if (!operatorId) return;
      const supabase = createClient();
      try {
        const statusMap = await getLatestReminderStatusByChild(supabase, operatorId, items.map((item) => item.childId));
        setReminderStatus(statusMap as ReminderStatuses);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Could not load reminder statuses.",
        );
      }
    }
    loadReminderStatuses();
  }, [operatorId, items.map((i) => i.childId).join(",")]);

  // Handle reminder send + update UI immediately (matching Children page pattern)
  async function handleRemind(childId: string) {
    if (pendingReminders.has(childId)) return;
    setPendingReminders((prev) => new Set(prev).add(childId));

    // Save previous entry for rollback
    const previousEntry = reminderStatus[childId];

    // Optimistically update UI immediately so the button changes instantly
    setReminderStatus((prev) => {
      const next: ReminderStatuses = { ...prev };
      next[childId] = {
        status: "queued",
        errorReason: null,
        errorCode: null,
        logId: null,
        createdAt: null,
      };
      return next;
    });

    try {
      const result = await queueReminder(childId);

      // Reconcile strictly with the real response
      if (result.status === "queued") {
        setReminderStatus((prev) => {
          const next: ReminderStatuses = { ...prev };
          next[childId] = {
            status: "queued",
            errorReason: null,
            errorCode: null,
            logId: result.logId ?? null,
            createdAt: result.createdAt ?? null,
          };
          return next;
        });
      } else if (
        result.status === "failed" ||
        result.status === "blocked_no_provider" ||
        result.status === "blocked_quota" ||
        result.status === "blocked_no_credits"
      ) {
        setReminderStatus((prev) => {
          const next: ReminderStatuses = { ...prev };
          next[childId] = {
            status: result.status,
            errorReason: result.errorReason ?? null,
            errorCode: result.errorCode ?? null,
            logId: result.logId ?? null,
            createdAt: result.createdAt ?? null,
          };
          return next;
        });
      } else {
        setReminderStatus((prev) => {
          const next: ReminderStatuses = { ...prev };
          next[childId] = {
            status: result.status ?? "idle",
            errorReason: result.errorReason ?? null,
            errorCode: result.errorCode ?? null,
            logId: result.logId ?? null,
            createdAt: result.createdAt ?? null,
          };
          return next;
        });
      }
    } catch (cause) {
      // Roll back the optimistic update on error; reflect honestly or roll back to previous
      setReminderStatus((prev) => {
        const next: ReminderStatuses = { ...prev };
        if (previousEntry) {
          next[childId] = previousEntry;
        } else {
          delete next[childId];
        }
        return next;
      });
      setError(
        cause instanceof Error ? cause.message : "Could not queue the reminder.",
      );
    } finally {
      setPendingReminders((prev) => {
        const next = new Set(prev);
        next.delete(childId);
        return next;
      });
    }
  }

  return (
    <div>
      {error ? (
        <p className="px-4 pt-3 text-xs text-overdue md:px-5">{error}</p>
      ) : null}
      <ul className="divide-y divide-line">
      {items.map((item) => {

        return (
          <li
            key={item.childId}
            className="flex flex-col gap-3 px-4 py-4 md:flex-row md:items-center md:justify-between md:px-5"
          >
            <div className="flex items-start gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-background text-xs font-semibold text-muted">
                {item.childName.split(" ").map((n) => n[0]).join("")}
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-medium text-foreground">
                  {item.childName}
                </p>
                <p className="truncate text-xs text-muted">
                  {item.parentName} · {item.phone}
                </p>
                <p className="mt-0.5 truncate text-xs text-muted">
                  {item.routeName}
                </p>
              </div>
            </div>
            <div className="flex items-center justify-between gap-3 pl-12 md:justify-end md:pl-0">
              <div className="text-right">
                <p className="text-sm font-semibold tabular-nums text-foreground">
                  {formatKes(item.balanceKes)}
                </p>
                <PaymentStatusBadge status={item.status} />
              </div>
              <RemindButton
                childId={item.childId}
                childName={item.childName}
                parentPhone={item.phone ?? ""}
                balanceKes={item.balanceKes ?? 0}
                providedStatus={reminderStatus[item.childId]?.status ?? undefined}
                operatorId={operatorId ?? undefined}
                onRemind={() => void handleRemind(item.childId)}
              />
            </div>
          </li>
        );
      })}
      </ul>
    </div>
  );
}