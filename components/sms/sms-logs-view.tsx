"use client";

import { useState } from "react";
import {
  Clock,
  MessageSquareText,
  ReceiptText,
  Send,
  TriangleAlert,
} from "lucide-react";
import type { SmsLogWithRecipient } from "@/types";
import { hashbackSettings, smsLogs } from "@/lib/dummy-data";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { SmsStatusBadge } from "@/components/ui/sms-status-badge";
import { PageHeader } from "@/components/layout/page-header";

type LogFilter = "all" | "reminders" | "receipts" | "failed";

const filters: Array<{ value: LogFilter; label: string }> = [
  { value: "all", label: "All activity" },
  { value: "reminders", label: "Reminders" },
  { value: "receipts", label: "Receipts" },
  { value: "failed", label: "Failed" },
];

function matchesFilter(log: SmsLogWithRecipient, filter: LogFilter): boolean {
  if (filter === "all") return true;
  if (filter === "reminders") return log.kind === "overdue_reminder";
  if (filter === "receipts") return log.kind === "payment_receipt";
  return log.status === "failed";
}

function SmsLogCard({ log }: { log: SmsLogWithRecipient }) {
  const isReminder = log.kind === "overdue_reminder";
  return (
    <article className="rounded-lg border border-line bg-card p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex items-center gap-2.5">
          <span
            className={cn(
              "flex h-8 w-8 shrink-0 items-center justify-center rounded-md",
              isReminder ? "bg-due/10 text-due" : "bg-paid/10 text-paid",
            )}
          >
            {isReminder ? (
              <Send className="h-4 w-4" aria-hidden="true" />
            ) : (
              <ReceiptText className="h-4 w-4" aria-hidden="true" />
            )}
          </span>
          <div>
            <p className="text-sm font-medium text-foreground">
              {isReminder ? "Overdue reminder" : "Payment receipt"}
            </p>
            <p className="text-xs text-muted">
              {log.parentName}
              {log.childName ? ` · ${log.childName}` : ""}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <SmsStatusBadge status={log.status} />
          <span className="text-xs tabular-nums text-muted">
            {formatDateTime(log.createdAt)}
          </span>
        </div>
      </div>
      <p className="mt-3 rounded-md bg-background px-3 py-2 text-xs leading-5 text-foreground">
        {log.message}
      </p>
      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] text-muted">
        <span>{log.toPhone}</span>
        {log.error ? (
          <span className="font-medium text-overdue">{log.error}</span>
        ) : (
          <span>
            {log.providerMessageId
              ? `HashBack ID ${log.providerMessageId}`
              : "Waiting for a batch"}
          </span>
        )}
      </div>
    </article>
  );
}

export function SmsLogsView() {
  const [filter, setFilter] = useState<LogFilter>("all");

  const counts = {
    queued: smsLogs.filter((log) => log.status === "queued").length,
    delivered: smsLogs.filter((log) => log.status === "delivered").length,
    failed: smsLogs.filter((log) => log.status === "failed").length,
  };

  const filtered = smsLogs.filter((log) => matchesFilter(log, filter));
  const queue = filtered.filter((log) => log.status === "queued");
  const history = filtered
    .filter((log) => log.status !== "queued")
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return (
    <div className="space-y-5">
      <PageHeader
        title="SMS Logs"
        description="Every HashBack reminder and receipt, queued or delivered."
        actions={
          <Badge tone="paid">
            {hashbackSettings.creditBalance.toLocaleString("en-KE")} SMS
            credits
          </Badge>
        }
      />

      <div className="grid grid-cols-3 gap-3">
        <div className="rounded-lg border border-line bg-card p-3">
          <div className="flex items-center gap-1.5 text-xs text-muted">
            <Clock className="h-3.5 w-3.5" aria-hidden="true" />
            Queued
          </div>
          <p className="mt-1 text-xl font-semibold tabular-nums text-foreground">
            {counts.queued}
          </p>
        </div>
        <div className="rounded-lg border border-line bg-card p-3">
          <div className="flex items-center gap-1.5 text-xs text-muted">
            <MessageSquareText className="h-3.5 w-3.5" aria-hidden="true" />
            Delivered
          </div>
          <p className="mt-1 text-xl font-semibold tabular-nums text-paid">
            {counts.delivered}
          </p>
        </div>
        <div className="rounded-lg border border-line bg-card p-3">
          <div className="flex items-center gap-1.5 text-xs text-muted">
            <TriangleAlert className="h-3.5 w-3.5" aria-hidden="true" />
            Failed
          </div>
          <p className="mt-1 text-xl font-semibold tabular-nums text-overdue">
            {counts.failed}
          </p>
        </div>
      </div>

      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {filters.map((item) => (
          <button
            key={item.value}
            type="button"
            onClick={() => setFilter(item.value)}
            aria-pressed={filter === item.value}
            className={cn(
              "h-10 shrink-0 rounded-full border px-3.5 text-xs font-medium transition-colors",
              filter === item.value
                ? "border-paid bg-paid text-white"
                : "border-line bg-card text-muted hover:text-foreground",
            )}
          >
            {item.label}
          </button>
        ))}
      </div>

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-foreground">Queue</h2>
          <span className="text-xs text-muted">
            {queue.length} waiting to send
          </span>
        </div>
        {queue.length > 0 ? (
          <div className="space-y-3">
            {queue.map((log) => (
              <SmsLogCard key={log.id} log={log} />
            ))}
          </div>
        ) : (
          <p className="rounded-lg border border-dashed border-line bg-card px-4 py-6 text-center text-xs text-muted">
            Nothing queued. Reminders you send from the Children page appear
            here first.
          </p>
        )}
      </section>

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-foreground">History</h2>
          <span className="text-xs text-muted">
            {history.length} messages
          </span>
        </div>
        {history.length > 0 ? (
          <div className="space-y-3">
            {history.map((log) => (
              <SmsLogCard key={log.id} log={log} />
            ))}
          </div>
        ) : (
          <p className="rounded-lg border border-dashed border-line bg-card px-4 py-6 text-center text-xs text-muted">
            No messages match this filter yet.
          </p>
        )}
      </section>
    </div>
  );
}
