"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import type { FollowUp } from "@/types";
import { formatKes } from "@/lib/format";
import { startOfNairobiDay } from "@/lib/reminder-templates";
import { getLatestReminderStatusByChild, type ReminderStatuses } from "@/lib/sms-status";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { PaymentStatusBadge } from "@/components/ui/payment-status-badge";
import { RemindButton } from "@/components/sms/RemindButton";
import { queueReminder } from "@/lib/reminders";

export function FollowUpList({ items }: { items: FollowUp[] }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [operator, setOperator] = useState<string | null>(null);
  const [reminderStatus, setReminderStatus] = useState<ReminderStatuses>({});

  useEffect(() => {
    async function loadOperator() {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const { data: operatorData, error: operatorError } = await supabase
        .from("operators")
        .select("id")
        .eq("auth_user_id", user.id)
        .single();
      if (operatorError || !operatorData) return;
      setOperator(operatorData.id);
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

  // Fresh look-up helper: returns the reminder kind for a child based on DB status
  const getChildReminderState = (childId: string) => {
    const detail = reminderStatus[childId];
    if (!detail) return { kind: "idle" as const };
    if (detail.status === "queued") return { kind: "queued" as const };
    if (detail.status === "sent" || detail.status === "delivered")
      return { kind: "reminded" as const };
    if (
      detail.status === "failed" ||
      detail.status === "blocked_no_provider" ||
      detail.status === "blocked_quota" ||
      detail.status === "blocked_no_credits"
    )
      return { kind: "retry" as const, log: detail };
    return { kind: "idle" as const };
  };

  // Handle reminder send + update UI immediately (matching Children page pattern)
  async function handleRemind(childId: string) {
    try {
      await queueReminder(childId);

      // Optimistically update UI immediately so the button changes instantly
      // (no waiting for router.refresh() or background re-fetch)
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

      // Re-fetch from DB in background to reconcile state
      // (never overwrites a confirmed queued row from this session)
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const statusMap = await getLatestReminderStatusByChild(
          supabase,
          operator!,
          [childId],
        );
        setReminderStatus((prev) => {
          const next: ReminderStatuses = { ...prev };
          const detail = statusMap[childId];
          if (detail && detail.status !== "queued") {
            // Server returned a non-queued status (sent, delivered, failed, canceled)
            // Reconcile by keeping the confirmed queued state from this session
            next[childId] = {
              status: "queued",
              errorReason: null,
              errorCode: null,
              logId: null,
              createdAt: null,
            };
          } else if (detail) {
            next[childId] = detail;
          }
          return next;
        });
      }
      router.refresh();
    } catch (cause) {
      // Revert the optimistic update on error
      setReminderStatus((prev) => {
        const next: ReminderStatuses = { ...prev };
        delete next[childId];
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
        const state = getChildReminderState(item.childId);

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
                status={reminderStatus[item.childId]?.status}
                operatorId={operator ?? undefined}
                onRemind={() => void handleRemind(item.childId)}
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