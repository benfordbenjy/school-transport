"use client";

import { useEffect, useState } from "react";
import type { FollowUp } from "@/types";
import { formatKes } from "@/lib/format";
import { getLatestReminderStatusByChild } from "@/lib/sms-status";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { PaymentStatusBadge } from "@/components/ui/payment-status-badge";
import { RemindButton } from "@/components/sms/RemindButton";

export function FollowUpList({ items }: { items: FollowUp[] }) {
  const [error, setError] = useState<string | null>(null);
  const [operator, setOperator] = useState<string | null>(null);
  const [reminderStatus, setReminderStatus] = useState<Map<string, "idle" | "queued" | "sent" | "delivered" | "failed" | "blocked_no_provider" | "blocked_quota" | "blocked_no_credits">>({} as unknown as Map<string, "idle" | "queued" | "sent" | "delivered" | "failed" | "blocked_no_provider" | "blocked_quota" | "blocked_no_credits">);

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
        setReminderStatus(statusMap as unknown as Map<string, "idle" | "queued" | "sent" | "delivered" | "failed" | "blocked_no_provider" | "blocked_quota" | "blocked_no_credits">);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Could not load reminder statuses.",
        );
      }
    }
    loadReminderStatuses();
  }, [operator, items.length]);

  return (
    <div>
      {error ? (
        <p className="px-4 pt-3 text-xs text-overdue md:px-5">{error}</p>
      ) : null}
      <ul className="divide-y divide-line">
      {items.map((item) => {
        const isQueued = reminderStatus.get(item.childId) === "queued";
        const isSentOrDelivered =
          reminderStatus.get(item.childId) === "sent" ||
          reminderStatus.get(item.childId) === "delivered";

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