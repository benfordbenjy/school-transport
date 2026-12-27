"use client";

import { useEffect, useState } from "react";
import type { FollowUp } from "@/types";
import { formatKes } from "@/lib/format";
import { getLatestReminderStatusByChild, type ReminderStatuses } from "@/lib/sms-status";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { PaymentStatusBadge } from "@/components/ui/payment-status-badge";
import { RemindButton } from "@/components/sms/RemindButton";
import { queueReminder } from "@/lib/reminders";

export function FollowUpList({ items }: { items: FollowUp[] }) {
  const [error, setError] = useState<string | null>(null);
  const [operator, setOperator] = useState<string | null>(null);
  const [reminderStatus, setReminderStatus] = useState<ReminderStatuses>({});

  useEffect(() => {
    async function loadOperator() {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      setOperator(user.id);
    }
    loadOperator();
  }, []);

  useEffect(() => {
    async function loadReminderStatuses() {
      if (!operator) return;
      const supabase = createClient();
      try {
        const statusMap = await getLatestReminderStatusByChild(supabase, operator, items.map((item) => item.childId));
        setReminderStatus(statusMap as ReminderStatuses);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Could not load reminder statuses.",
        );
      }
    }
    loadReminderStatuses();
  }, [operator, items.length]);

  // Fresh look-up helper: returns the current reminder status for a child
  const getReminderStatus = (childId: string) => {
    const status = reminderStatus[childId]?.status;
    return { isQueued: status === "queued", isSentOrDelivered: status === "sent" || status === "delivered" };
  };

  // Handle reminder send + re-fetch status so UI updates immediately
  async function handleRemind(childId: string) {
    try {
      await queueReminder(childId);
      // Re-fetch from DB so the UI updates immediately (no manual refresh needed)
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const statusMap = await getLatestReminderStatusByChild(
          supabase,
          user.id,
          [childId],
        );
        setReminderStatus((prev) => {
          const next: ReminderStatuses = { ...prev };
          const detail = statusMap[childId];
          if (detail) {
            next[childId] = detail;
          } else {
            next[childId] = {
              status: "queued",
              errorReason: null,
              errorCode: null,
              logId: null,
              createdAt: null,
            };
          }
          return next;
        });
      }
    } catch (cause) {
      // Error handled by queueReminder's own throw; we just don't update state
    }
  }

  return (
    <div>
      {error ? (
        <p className="px-4 pt-3 text-xs text-overdue md:px-5">{error}</p>
      ) : null}
      <ul className="divide-y divide-line">
      {items.map((item) => {
        const { isQueued, isSentOrDelivered } = getReminderStatus(item.childId);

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
                onStatusChange={(status) => {
                  // Handle status change notification if needed
                  console.log(`Child ${item.childId} status: ${status}`);
                }}
              />
            </div>
          </li>
        );
      })}
      </ul>
    </div>
  );
}