"use client";

import { useEffect, useState } from "react";
import {
  Clock,
  MessageSquareText,
  Play,
  ReceiptText,
  Send,
  Trash2,
  TriangleAlert,
} from "lucide-react";
import type { SmsLogWithRecipient } from "@/types";
import { formatDateTime } from "@/lib/format";
import { cn } from "@/lib/utils";
import { createClient } from "@/lib/supabase/client";
import { getSmsLogs } from "@/lib/queries";
import { useAutoDismiss } from "@/lib/use-auto-dismiss";
import { useLiveVersion } from "@/lib/use-live-version";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { SkeletonCardList } from "@/components/ui/skeleton";
import { SmsStatusBadge } from "@/components/ui/sms-status-badge";
import { PageHeader } from "@/components/layout/page-header";
import { useOperator } from "@/components/providers/operator-provider";
import { SmsUsageMeter } from "./sms-usage-meter";

type LogFilter = "all" | "reminders" | "receipts" | "failed";

const filters: Array<{ value: LogFilter; label: string }> = [
  { value: "all", label: "All" },
  { value: "reminders", label: "Overdue Reminders" },
  { value: "receipts", label: "Payment Receipts" },
  { value: "failed", label: "Failed" },
];

interface ReminderRunSummary {
  scanned: number;
  sent: number;
  skipped: number;
  failed: number;
}

function matchesFilter(
  log: SmsLogWithRecipient,
  filter: LogFilter,
): boolean {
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
          <span className="min-w-0 font-medium break-all text-overdue">
            {log.error}
          </span>
        ) : (
          <span className="min-w-0 break-all">
            {log.providerMessageId
              ? `Message ID ${log.providerMessageId}`
              : "Waiting for a batch"}
          </span>
        )}
      </div>
    </article>
  );
}

export function SmsLogsView() {
  const {
    operator,
    loading: operatorLoading,
    error: operatorError,
  } = useOperator();
  const [logs, setLogs] = useState<SmsLogWithRecipient[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<LogFilter>("all");
  const [running, setRunning] = useState(false);
  const [runMessage, setRunMessage] = useState<string | null>(null);
  const [runError, setRunError] = useState<string | null>(null);
  const [confirmClear, setConfirmClear] = useState(false);
  const [clearing, setClearing] = useState(false);

  const liveVersion = useLiveVersion();

  useAutoDismiss(runMessage, () => setRunMessage(null));

  useEffect(() => {
    if (!operator) return;
    const operatorId = operator.id;
    let cancelled = false;

    async function load() {
      try {
        const list = await getSmsLogs(createClient(), operatorId);
        if (!cancelled) {
          setLogs(list);
          setError(null);
        }
      } catch (cause) {
        if (!cancelled) {
          setError(
            cause instanceof Error ? cause.message : "Could not load SMS logs.",
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [operator, liveVersion]);

  async function handleRunReminders() {
    setRunning(true);
    setRunError(null);
    setRunMessage(null);
    try {
      const response = await fetch("/api/sms/run-reminders", {
        method: "POST",
      });
      const payload = (await response.json().catch(() => null)) as
        | (ReminderRunSummary & { error?: string })
        | null;
      if (!response.ok || !payload) {
        throw new Error(
          payload?.error ?? `Run failed (${response.status}).`,
        );
      }
      setRunMessage(
        `Scanned ${payload.scanned} children: ${payload.sent} sent, ${payload.skipped} skipped, ${payload.failed} failed.`,
      );
      if (operator) {
        const list = await getSmsLogs(createClient(), operator.id);
        setLogs(list);
      }
    } catch (cause) {
      setRunError(
        cause instanceof Error ? cause.message : "Could not run reminders.",
      );
    } finally {
      setRunning(false);
    }
  }

  async function handleClearLogs() {
    if (!operator) return;
    setClearing(true);
    setRunError(null);
    try {
      const supabase = createClient();
      const { error: deleteError } = await supabase
        .from("sms_logs")
        .delete()
        .eq("operator_id", operator.id);
      if (deleteError) throw new Error(deleteError.message);
      setLogs([]);
      setConfirmClear(false);
      setRunMessage("SMS logs cleared.");
    } catch (cause) {
      setRunError(
        cause instanceof Error
          ? cause.message
          : "Could not clear the SMS logs.",
      );
    } finally {
      setClearing(false);
    }
  }

  const counts = {
    queued: logs.filter((log) => log.status === "queued").length,
    delivered: logs.filter((log) => log.status === "delivered").length,
    failed: logs.filter((log) => log.status === "failed").length,
  };

  const isLoading = operatorLoading || (operator ? loading : false);
  const filtered = logs.filter((log) => matchesFilter(log, filter));
  const queue = filtered.filter((log) => log.status === "queued");
  const history = filtered
    .filter((log) => log.status !== "queued")
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

  return (
    <div className="space-y-5">
      <PageHeader
        title="SMS Logs"
        description="Every automated reminder and receipt, queued or delivered."
        actions={
          <>
            <Badge tone="neutral">Automated SMS</Badge>
            <Button
              onClick={() => void handleRunReminders()}
              disabled={running || !operator}
            >
              <Play className="h-4 w-4" />
              {running ? "Running..." : "Run reminders now"}
            </Button>
            <Button
              variant="secondary"
              onClick={() => setConfirmClear(true)}
              disabled={clearing || logs.length === 0}
            >
              <Trash2 className="h-4 w-4" />
              Clear logs
            </Button>
          </>
        }
      />

      {runMessage ? (
        <p className="rounded-md border border-paid/20 bg-paid/5 px-3 py-2 text-sm text-paid">
          {runMessage}
        </p>
      ) : null}
      {runError ? (
        <p className="rounded-md border border-overdue/20 bg-overdue/5 px-3 py-2 text-sm text-overdue">
          {runError}
        </p>
      ) : null}

      {operatorError || (!operatorLoading && !operator) ? (
        <p className="rounded-md border border-overdue/20 bg-overdue/5 px-3 py-2 text-sm text-overdue">
          {operatorError ??
            "Could not load your operator profile. Refresh the page or sign in again."}
        </p>
      ) : null}

      {error ? (
        <p className="rounded-md border border-overdue/20 bg-overdue/5 px-3 py-2 text-sm text-overdue">
          {error}
        </p>
      ) : null}

      <SmsUsageMeter />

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

      {isLoading ? (
        <div aria-busy="true" aria-label="Loading...">
          <SkeletonCardList count={3} />
        </div>
      ) : null}

      {!isLoading && logs.length === 0 ? (
        <p className="rounded-lg border border-dashed border-line bg-card px-4 py-10 text-center text-xs text-muted">
          No SMS activity yet. Reminders you send from the Children page and
          receipts for recorded payments will appear here.
        </p>
      ) : null}

      {!isLoading && logs.length > 0 ? (
        <>
          <div className="flex flex-wrap gap-1.5">
            {filters.map((item) => (
              <button
                key={item.value}
                type="button"
                onClick={() => setFilter(item.value)}
                aria-pressed={filter === item.value}
                className={cn(
                  "h-12 shrink-0 rounded-full border px-3.5 text-xs font-medium transition-colors md:h-10",
                  filter === item.value
                    ? "border-paid bg-paid text-white"
                    : "border-line bg-card text-muted hover:text-foreground",
                )}
              >
                {item.label}
              </button>
            ))}
          </div>

          <section className="content-fade-in space-y-3">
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
                Nothing queued right now.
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
        </>
      ) : null}

      {confirmClear ? (
        <Modal
          open
          onClose={() => setConfirmClear(false)}
          title="Clear SMS logs"
          description="This cannot be undone."
        >
          <div className="space-y-4">
            <p className="text-sm leading-6 text-foreground">
              Clear {logs.length} SMS {logs.length === 1 ? "log" : "logs"}? The
              queue and history for your account will be removed.
            </p>
            <div className="flex flex-col-reverse gap-2 border-t border-line pt-4 sm:flex-row sm:justify-end">
              <Button
                variant="secondary"
                onClick={() => setConfirmClear(false)}
                disabled={clearing}
              >
                Cancel
              </Button>
              <Button
                variant="danger"
                onClick={() => void handleClearLogs()}
                disabled={clearing}
              >
                {clearing ? "Clearing..." : "Clear logs"}
              </Button>
            </div>
          </div>
        </Modal>
      ) : null}
    </div>
  );
}
