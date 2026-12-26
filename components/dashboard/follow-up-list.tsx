"use client";

import { useEffect, useState } from "react";
import { Send } from "lucide-react";
import type { FollowUp } from "@/types";
import { formatKes } from "@/lib/format";
import { queueReminder } from "@/lib/reminders";
import { initials } from "@/lib/utils";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { PaymentStatusBadge } from "@/components/ui/payment-status-badge";

export function FollowUpList({ items }: { items: FollowUp[] }) {
  const [queued, setQueued] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    async function loadQueued() {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      const { data: logs } = await supabase
        .from("sms_logs")
        .select("child_id, status")
        .eq("operator_id", user.id)
        .eq("kind", "overdue_reminder")
        .gte("created_at", new Date().toISOString().split("T")[0] + "T00:00:00.000Z");
      const queuedIds: string[] = [];
      if (logs) {
        for (const log of logs) {
          if (log.status === "queued" || log.status === "sent") {
            if (log.child_id) {
              queuedIds.push(log.child_id);
            }
          }
        }
      }
      setQueued(queuedIds);
    }
    loadQueued();
  }, [items.length]);

  async function sendReminder(childId: string) {
    try {
      await queueReminder(childId);
      setQueued((previous) =>
        previous.includes(childId) ? previous : [...previous, childId],
      );
      setError(null);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Could not queue the reminder.",
      );
    }
  }

  return (
    <div>
      {error ? (
        <p className="px-4 pt-3 text-xs text-overdue md:px-5">{error}</p>
      ) : null}
      <ul className="divide-y divide-line">
      {items.map((item) => {
        const isQueued = queued.includes(item.childId);
        return (
          <li
            key={item.childId}
            className="flex flex-col gap-3 px-4 py-4 md:flex-row md:items-center md:justify-between md:px-5"
          >
            <div className="flex items-start gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-background text-xs font-semibold text-muted">
                {initials(item.childName)}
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
              <Button
                size="sm"
                variant={isQueued ? "secondary" : "primary"}
                onClick={() => void sendReminder(item.childId)}
                disabled={isQueued}
              >
                <Send className="h-3.5 w-3.5" />
                {isQueued ? "Queued" : "Remind"}
              </Button>
            </div>
          </li>
        );
      })}
      </ul>
    </div>
  );
}
