"use client";

import { useEffect, useMemo, useState } from "react";
import {
  ClipboardPaste,
  Clock,
  Pencil,
  Plus,
  ReceiptText,
  Search,
  Send,
  Smartphone,
  Trash2,
  Upload,
  Wallet,
  RotateCw,
  Check,
} from "lucide-react";
import type { ChildRecord, PaymentStatus } from "@/types";
import type {
  MpesaTransactionRow,
  ParentRow,
  RouteRow,
  SmsLogRow,
} from "@/types/database";
import { formatDateTime, formatKes } from "@/lib/format";
import { cn, initials } from "@/lib/utils";
import { createClient } from "@/lib/supabase/client";
import { notifyPaymentsChanged } from "@/lib/events";
import { resolvePlanAccess } from "@/lib/plan";
import { useAutoDismiss } from "@/lib/use-auto-dismiss";
import { useLiveVersion } from "@/lib/use-live-version";
import {
  getChildren,
  getMpesaInbox,
  getParents,
  getReminderLogs,
  getRoutes,
  nextPaymentCode,
} from "@/lib/queries";
import { startOfNairobiDay } from "@/lib/reminder-templates";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { PaymentStatusBadge } from "@/components/ui/payment-status-badge";
import {
  SkeletonCardList,
  SkeletonTableRow,
} from "@/components/ui/skeleton";
import {
  UpgradePrompt,
  type UpgradePromptState,
} from "@/components/ui/upgrade-prompt";
import { PageHeader } from "@/components/layout/page-header";
import { useOperator } from "@/components/providers/operator-provider";
import { ChildModal } from "./child-modal";
import { CsvImportModal } from "./csv-import-modal";
import { MpesaStatementModal } from "./mpesa-statement-modal";
import { PaymentModal, type PaymentFormValues } from "./payment-modal";
import { AssignPaymentModal } from "./assign-payment-modal";
import { RequestPaymentModal } from "./request-payment-modal";
import { SmsPasteModal } from "./sms-paste-modal";

type StatusFilter = "all" | "overdue" | "partial" | "cleared";

const statusFilters: Array<{ value: StatusFilter; label: string }> = [
  { value: "all", label: "All" },
  { value: "overdue", label: "Overdue" },
  { value: "partial", label: "Partial" },
  { value: "cleared", label: "Cleared" },
];

function matchesStatus(status: PaymentStatus, filter: StatusFilter): boolean {
  if (filter === "all") return true;
  if (filter === "cleared") return status === "paid";
  if (filter === "overdue") return status === "overdue";
  return status === "partial" || status === "due_soon" || status === "pending";
}

export function ChildrenView() {
  const {
    operator,
    plan,
    loading: operatorLoading,
    error: operatorError,
  } = useOperator();
  const access = resolvePlanAccess(operator, plan);
  const [upgrade, setUpgrade] = useState<UpgradePromptState | null>(null);
  const [records, setRecords] = useState<ChildRecord[]>([]);
  const [routeOptions, setRouteOptions] = useState<RouteRow[]>([]);
  const [parentOptions, setParentOptions] = useState<ParentRow[]>([]);
  const [inbox, setInbox] = useState<MpesaTransactionRow[]>([]);
  const [assignTarget, setAssignTarget] = useState<MpesaTransactionRow | null>(
    null,
  );
  const [importOpen, setImportOpen] = useState(false);
  const [statementOpen, setStatementOpen] = useState(false);
  const [pasteOpen, setPasteOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [routeFilter, setRouteFilter] = useState("all");
  const [childModal, setChildModal] = useState<{
    open: boolean;
    child: ChildRecord | null;
  }>({ open: false, child: null });
  const [paymentChild, setPaymentChild] = useState<ChildRecord | null>(null);
  const [bulkOpen, setBulkOpen] = useState(false);
  const [requestChild, setRequestChild] = useState<ChildRecord | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ChildRecord | null>(null);
  const [deleteParentToo, setDeleteParentToo] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [cleanupOpen, setCleanupOpen] = useState(false);
  const [cleaning, setCleaning] = useState(false);
  const [reminderLogs, setReminderLogs] = useState<SmsLogRow[]>([]);
  const [reminding, setReminding] = useState<string | null>(null);
  const [retryingSms, setRetryingSms] = useState(false);
  const [retrySmsLogId, setRetrySmsLogId] = useState<string | null>(null);

  const liveVersion = useLiveVersion();

  useAutoDismiss(notice, () => setNotice(null));

  useEffect(() => {
    if (!operator) return;
    const operatorId = operator.id;
    let cancelled = false;

    async function load() {
      try {
        const supabase = createClient();
        const [childList, routeList, parentList, inboxList, reminderLogList] =
          await Promise.all([
            getChildren(supabase, operatorId),
            getRoutes(supabase, operatorId),
            getParents(supabase, operatorId),
            getMpesaInbox(supabase, operatorId),
            getReminderLogs(supabase, operatorId),
          ]);
        if (!cancelled) {
          setRecords(childList);
          setRouteOptions(routeList);
          setParentOptions(parentList);
          setInbox(inboxList);
          setReminderLogs(reminderLogList);
          setError(null);
        }
      } catch (cause) {
        if (!cancelled) {
          setError(
            cause instanceof Error
              ? cause.message
              : "Could not load children.",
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

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    return records.filter((child) => {
      const haystack = [
        child.fullName,
        child.parent.fullName,
        child.parent.phone,
        child.schoolName,
        child.routeName ?? "",
      ]
        .join(" ")
        .toLowerCase();
      const matchesQuery = term.length === 0 || haystack.includes(term);
      const matchesRoute =
        routeFilter === "all" || child.routeId === routeFilter;
      return (
        matchesQuery &&
        matchesRoute &&
        matchesStatus(child.paymentStatus, statusFilter)
      );
    });
  }, [records, query, routeFilter, statusFilter]);

  function openRegister() {
    if (!operator) return;
    if (access.blocked) {
      setUpgrade({
        title: "Account unavailable",
        message:
          access.blockReason ?? "Contact the platform admin to continue.",
      });
      return;
    }
    if (records.length >= access.maxChildren) {
      setUpgrade({
        title: "Plan limit reached",
        message: `Your ${access.planName} plan allows ${access.maxChildren} children. Upgrade to register more.`,
      });
      return;
    }
    setChildModal({ open: true, child: null });
  }

  async function handleSaveChild(record: ChildRecord) {
    if (!operator) throw new Error("Sign in to save children.");
    const supabase = createClient();
    const isEdit = records.some((item) => item.id === record.id);
    if (!isEdit && records.length >= access.maxChildren) {
      throw new Error(
        `Your ${access.planName} plan allows ${access.maxChildren} children. Upgrade to add more.`,
      );
    }
    const parentExists = parentOptions.some(
      (parent) => parent.id === record.parent.id,
    );

    let parentId = record.parent.id;
    if (parentExists) {
      const { error: parentError } = await supabase
        .from("parents")
        .update({
          full_name: record.parent.fullName,
          phone: record.parent.phone,
          email: record.parent.email,
          notes: record.parent.notes,
        })
        .eq("id", parentId);
      if (parentError) throw new Error(parentError.message);
    } else {
      const { data: parentRow, error: parentError } = await supabase
        .from("parents")
        .insert({
          operator_id: operator.id,
          full_name: record.parent.fullName,
          phone: record.parent.phone,
          email: record.parent.email,
          notes: record.parent.notes,
        })
        .select("id")
        .single();
      if (parentError) throw new Error(parentError.message);
      parentId = parentRow.id;
    }

    if (isEdit) {
      const { error: childError } = await supabase
        .from("children")
        .update({
          parent_id: parentId,
          full_name: record.fullName,
          school_name: record.schoolName,
          grade: record.grade,
          route_id: record.routeId,
          pickup_point: record.pickupPoint,
          monthly_fee_kes: record.monthlyFeeKes,
          billing_cycle: record.billingCycle,
          next_due_date: record.nextDueDate,
        })
        .eq("id", record.id);
      if (childError) throw new Error(childError.message);
    } else {
      const { error: childError } = await supabase.from("children").insert({
        operator_id: operator.id,
        parent_id: parentId,
        route_id: record.routeId,
        full_name: record.fullName,
        school_name: record.schoolName,
        grade: record.grade,
        pickup_point: record.pickupPoint,
        monthly_fee_kes: record.monthlyFeeKes,
        payment_code: record.paymentCode,
        billing_cycle: record.billingCycle,
        next_due_date: record.nextDueDate,
      });
      if (childError) throw new Error(childError.message);
    }

    const [refreshedChildren, refreshedParents] = await Promise.all([
      getChildren(supabase, operator.id),
      getParents(supabase, operator.id),
    ]);
    setRecords(refreshedChildren);
    setParentOptions(refreshedParents);
    setChildModal({ open: false, child: null });
    setNotice(`${record.fullName} saved.`);
  }

  async function handleSavePayment(values: PaymentFormValues) {
    if (!operator) throw new Error("Sign in to record payments.");
    const operatorId = operator.id;

    const response = await fetch("/api/payments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        childId: values.childId,
        amountKes: values.amountKes,
        channel: values.channel,
        mpesaReceipt: values.mpesaReceipt,
        notes: values.notes,
      }),
    });
    const payload = (await response.json().catch(() => null)) as
      | {
          error?: string;
          smsError?: string | null;
          sms?: {
            status: string;
            sent: boolean;
            errorCode: string | null;
            errorReason: string | null;
            logId: string | null;
            mode: string;
          };
        }
      | null;
    if (!response.ok) {
      throw new Error(
        payload?.error ?? `Payment failed (${response.status}).`,
      );
    }

    const refreshed = await getChildren(createClient(), operatorId);
    setRecords(refreshed);
    setPaymentChild(null);
    setRetrySmsLogId(null);

    const sms = payload?.sms ?? null;
    if (sms?.sent) {
      setNotice(
        `Payment of ${formatKes(values.amountKes)} recorded. Receipt SMS sent.`,
      );
    } else {
      const reason =
        sms?.errorReason ??
        sms?.errorCode ??
        payload?.smsError ??
        "Receipt SMS was not sent.";
      setNotice(
        `Payment of ${formatKes(values.amountKes)} recorded, but SMS was NOT sent — ${reason}.`,
      );
      if (sms?.logId) {
        setRetrySmsLogId(sms.logId);
      }
    }
    notifyPaymentsChanged();
  }

  async function handleRetryPaymentSms() {
    if (!operator || !retrySmsLogId) return;
    setRetryingSms(true);
    try {
      const response = await fetch("/api/sms/retry", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ smsLogIds: [retrySmsLogId] }),
      });
      const payload = await response.json().catch(() => null);
      if (!response.ok || !payload) {
        throw new Error(`Retry failed (${response.status}).`);
      }
      setNotice(`SMS retry ${payload.succeeded ? "sent" : "blocked/failed"}.`);
      setRetrySmsLogId(null);
    } catch (cause) {
      setNotice(
        cause instanceof Error ? cause.message : "Could not retry SMS.",
      );
    } finally {
      setRetryingSms(false);
    }
  }

  async function handleBulkComplete(message: string) {
    if (!operator) return;
    const supabase = createClient();
    setRecords(await getChildren(supabase, operator.id));
    setBulkOpen(false);
    setPaymentChild(null);
    setNotice(message);
    notifyPaymentsChanged();
  }

  async function handleCleanupParents() {
    if (!operator) return;
    const operatorId = operator.id;
    const ids = orphanParents.map((parent) => parent.id);
    if (ids.length === 0) {
      setCleanupOpen(false);
      return;
    }
    setCleaning(true);
    setError(null);
    try {
      const supabase = createClient();
      const { error: deleteError } = await supabase
        .from("parents")
        .delete()
        .in("id", ids);
      if (deleteError) throw new Error(deleteError.message);

      const [childList, parentList] = await Promise.all([
        getChildren(supabase, operatorId),
        getParents(supabase, operatorId),
      ]);
      setRecords(childList);
      setParentOptions(parentList);
      setCleanupOpen(false);
      setNotice(
        `${ids.length} unused parent contact${ids.length === 1 ? "" : "s"} removed.`,
      );
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Could not clean up parent contacts.",
      );
    } finally {
      setCleaning(false);
    }
  }

  async function handleReminder(child: ChildRecord) {
    if (!operator) return;
    setReminding(child.id);
    setError(null);
    try {
      const response = await fetch("/api/sms/reminder", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ childId: child.id }),
      });
      const payload = (await response.json().catch(() => null)) as
        | {
            ok?: boolean;
            status?: string;
            duplicate?: boolean;
            errorReason?: string | null;
            logId?: string | null;
            error?: string;
          }
        | null;
      if (!response.ok || !payload?.ok) {
        throw new Error(
          payload?.error ?? `Reminder failed (${response.status}).`,
        );
      }

      // Refresh from DB truth so the button reflects the persisted row.
      const supabase = createClient();
      const [childList, logs] = await Promise.all([
        getChildren(supabase, operator.id),
        getReminderLogs(supabase, operator.id),
      ]);
      setRecords(childList);
      setReminderLogs(logs);

      if (payload.status === "sent" || payload.status === "delivered") {
        setNotice(`Reminder sent to ${child.parent.fullName}.`);
      } else if (payload.duplicate) {
        setNotice(`Reminder already queued for ${child.parent.fullName}.`);
      } else {
        setNotice(`Reminder queued for ${child.parent.fullName}.`);
      }
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Could not send the reminder.",
      );
    } finally {
      setReminding(null);
    }
  }

  async function handleRetrySms(smsLogId: string) {
    if (!operator) return;
    setRetryingSms(true);
    setError(null);
    try {
      const response = await fetch("/api/sms/retry", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ smsLogIds: [smsLogId] }),
      });
      const payload = (await response.json().catch(() => null)) as
        | { succeeded?: number; failed?: number; blocked?: number; error?: string }
        | null;
      if (!response.ok || !payload) {
        throw new Error(`Retry failed (${response.status}).`);
      }
      const supabase = createClient();
      const [childList, logs] = await Promise.all([
        getChildren(supabase, operator.id),
        getReminderLogs(supabase, operator.id),
      ]);
      setRecords(childList);
      setReminderLogs(logs);
      setNotice(
        `Retry complete: ${payload.succeeded} sent, ${payload.failed} failed, ${payload.blocked} blocked.`,
      );
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Could not retry the reminder.",
      );
    } finally {
      setRetryingSms(false);
    }
  }

  async function handleDelete() {
    if (!deleteTarget || !operator) return;
    const operatorId = operator.id;
    const target = deleteTarget;
    setDeleting(true);
    setError(null);
    try {
      const supabase = createClient();
      let message = `${target.fullName} was deleted.`;

      if (deleteParentToo) {
        const { error: parentError } = await supabase
          .from("parents")
          .delete()
          .eq("id", target.parentId);
        if (parentError) throw new Error(parentError.message);
        message = `${target.parent.fullName} and all their children were deleted.`;
      } else {
        const { error: childError } = await supabase
          .from("children")
          .delete()
          .eq("id", target.id);
        if (childError) throw new Error(childError.message);

        const { count, error: countError } = await supabase
          .from("children")
          .select("id", { count: "exact", head: true })
          .eq("parent_id", target.parentId);
        if (countError) throw new Error(countError.message);

        if ((count ?? 0) === 0) {
          const { error: parentError } = await supabase
            .from("parents")
            .delete()
            .eq("id", target.parentId);
          if (parentError) throw new Error(parentError.message);
          message = `${target.fullName} and their parent contact were deleted.`;
        }
      }

      const [childList, parentList] = await Promise.all([
        getChildren(supabase, operatorId),
        getParents(supabase, operatorId),
      ]);
      setRecords(childList);
      setParentOptions(parentList);
      setDeleteTarget(null);
      setDeleteParentToo(false);
      setNotice(message);
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Could not delete the record.",
      );
    } finally {
      setDeleting(false);
    }
  }

  const isLoading = operatorLoading || (operator ? loading : false);
  const deleteSiblingCount = deleteTarget
    ? records.filter(
        (item) =>
          item.parentId === deleteTarget.parentId &&
          item.id !== deleteTarget.id,
      ).length
    : 0;
  const orphanParents = parentOptions.filter(
    (parent) => !records.some((child) => child.parentId === parent.id),
  );

  function openDeleteDialog(child: ChildRecord) {
    setDeleteTarget(child);
    setDeleteParentToo(false);
  }

  function childReminderState(childId: string) {
    const todayStart = startOfNairobiDay(new Date()).toISOString();
    const childLogs = reminderLogs.filter(
      (log) => log.child_id === childId && log.created_at >= todayStart,
    );
    const latest = childLogs.sort(
      (a, b) => b.created_at.localeCompare(a.created_at),
    )[0];
    if (!latest) return { kind: "idle" as const };
    if (latest.status === "queued") return { kind: "queued" as const };
    if (latest.status === "sent" || latest.status === "delivered")
      return { kind: "reminded" as const };
    if (
      latest.status === "failed" ||
      latest.status === "blocked_no_provider" ||
      latest.status === "blocked_quota" ||
      latest.status === "blocked_no_credits"
    )
      return { kind: "retry" as const, log: latest };
    return { kind: "idle" as const };
  }

  function ReminderButton({
    child,
    onRetry,
  }: {
    child: ChildRecord;
    onRetry: (smsLogId: string) => void;
  }) {
    const state = childReminderState(child.id);
    const busy = reminding === child.id;
    const unpaid = child.paymentStatus !== "paid";

    if (!unpaid) return null;

    if (state.kind === "idle") {
      return (
        <Button
          size="sm"
          variant="primary"
          onClick={() => void handleReminder(child)}
          disabled={busy}
          aria-label={`Remind ${child.parent.fullName}`}
        >
          {busy ? (
            <>
              <Clock className="h-3.5 w-3.5 animate-spin" /> Queuing…
            </>
          ) : (
            <>
              <Send className="h-3.5 w-3.5" />
              Remind
            </>
          )}
        </Button>
      );
    }

    if (state.kind === "queued") {
      return (
        <Button
          size="sm"
          variant="secondary"
          disabled
          aria-label={`Reminder queued for ${child.parent.fullName}`}
        >
          <Clock className="h-3.5 w-3.5" />
          Queued
        </Button>
      );
    }

    if (state.kind === "reminded") {
      return (
        <Button
          size="sm"
          variant="secondary"
          disabled
          aria-label={`Already reminded ${child.parent.fullName} today`}
        >
          <Check className="h-3.5 w-3.5" />
          Reminded
        </Button>
      );
    }

    // state.kind === "retry"
    return (
      <Button
        size="sm"
        variant="secondary"
        onClick={() => void onRetry(state.log!.id)}
        disabled={retryingSms}
        aria-label={`Retry reminder for ${child.parent.fullName}`}
      >
        <RotateCw className="h-3.5 w-3.5" />
        Retry SMS
      </Button>
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Children"
        description="Registered children, their parents and fee status."
        actions={
          <>
            <Button
              variant="secondary"
              onClick={() => setPasteOpen(true)}
              disabled={!operator}
            >
              <ClipboardPaste className="h-4 w-4" />
              Quick record
            </Button>
            <Button
              variant="secondary"
              onClick={() => setStatementOpen(true)}
              disabled={!operator}
            >
              <ReceiptText className="h-4 w-4" />
              Import statement
            </Button>
            <Button
              variant="secondary"
              onClick={() => setImportOpen(true)}
              disabled={!operator}
            >
              <Upload className="h-4 w-4" />
              Import CSV
            </Button>
            <Button onClick={openRegister} disabled={!operator}>
              <Plus className="h-4 w-4" />
              Register child
            </Button>
          </>
        }
      />

      {operatorError || (!operatorLoading && !operator) ? (
        <p className="rounded-md border border-overdue/20 bg-overdue/5 px-3 py-2 text-sm text-overdue">
          {operatorError ??
            "Could not load your operator profile. Refresh the page or sign in again."}
        </p>
      ) : null}

      {error ? (
        <div className="flex items-center justify-between gap-3 rounded-md border border-overdue/20 bg-overdue/5 px-3 py-2 text-sm text-overdue">
          <span>{error}</span>
          <button
            type="button"
            onClick={() => setError(null)}
            aria-label="Dismiss error"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md hover:bg-overdue/10"
          >
            &times;
          </button>
        </div>
      ) : null}

      {notice ? (
        <div
          className={cn(
            "flex items-center justify-between gap-3 rounded-md border px-3 py-2 text-sm",
            retrySmsLogId
              ? "border-due/20 bg-due/5 text-due"
              : "border-paid/20 bg-paid/5 text-paid",
          )}
        >
          <span>{notice}</span>
          {retrySmsLogId && !retryingSms ? (
            <Button
              size="sm"
              variant="secondary"
              onClick={handleRetryPaymentSms}
              aria-label="Retry receipt SMS"
            >
              <RotateCw className="h-3.5 w-3.5" />
              Retry SMS
            </Button>
          ) : null}
          {retryingSms ? (
            <span className="text-xs">Retrying…</span>
          ) : (
            <button
              type="button"
              onClick={() => setNotice(null)}
              aria-label="Dismiss message"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md hover:bg-paid/10"
            >
              &times;
            </button>
          )}
        </div>
      ) : null}

      {!isLoading && orphanParents.length > 0 ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-due/20 bg-due/5 px-3 py-2 text-xs text-due">
          <span>
            {orphanParents.length} unused parent contact
            {orphanParents.length === 1 ? "" : "s"} with no children.
          </span>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => setCleanupOpen(true)}
          >
            Clean up
          </Button>
        </div>
      ) : null}

      {isLoading ? (
        <div
          className="overflow-hidden rounded-lg border border-line bg-card"
          aria-busy="true"
          aria-label="Loading..."
        >
          <div className="hidden md:block">
            {[0, 1, 2, 3, 4].map((index) => (
              <SkeletonTableRow key={index} columns={6} />
            ))}
          </div>
          <div className="p-4 md:hidden">
            <SkeletonCardList count={3} />
          </div>
        </div>
      ) : null}

      {!isLoading && records.length === 0 ? (
        <section className="rounded-lg border border-dashed border-line bg-card px-4 py-10 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-paid/10 text-paid">
            <Plus className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="mt-4 text-sm font-semibold text-foreground">
            No children registered
          </h2>
          <p className="mx-auto mt-1 max-w-sm text-xs leading-5 text-muted">
            Register a child and their parent contact to start tracking fees,
            routes and SMS reminders for your shuttle.
          </p>
          <Button className="mt-4" onClick={openRegister}>
            <Plus className="h-4 w-4" />
            Register your first child
          </Button>
        </section>
      ) : null}

      {!isLoading && records.length > 0 ? (
        <>
          <div className="space-y-3">
            <div className="relative">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted"
                aria-hidden="true"
              />
              <Input
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search child, parent, phone or school"
                className="pl-9"
                aria-label="Search children"
              />
            </div>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex flex-wrap gap-1.5">
                {statusFilters.map((filter) => (
                  <button
                    key={filter.value}
                    type="button"
                    onClick={() => setStatusFilter(filter.value)}
                    aria-pressed={statusFilter === filter.value}
                    className={cn(
                      "h-12 shrink-0 rounded-full border px-3.5 text-xs font-medium transition-colors md:h-10",
                      statusFilter === filter.value
                        ? "border-paid bg-paid text-white"
                        : "border-line bg-card text-muted hover:text-foreground",
                    )}
                  >
                    {filter.label}
                  </button>
                ))}
              </div>
              <Select
                value={routeFilter}
                onChange={(event) => setRouteFilter(event.target.value)}
                aria-label="Filter by route"
                className="sm:w-56"
              >
                <option value="all">All routes & vans</option>
                {routeOptions.map((route) => (
                  <option key={route.id} value={route.id}>
                    {route.name}
                  </option>
                ))}
              </Select>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => {
                  setPaymentChild(null);
                  setBulkOpen(true);
                }}
              >
                <ClipboardPaste className="h-3.5 w-3.5" />
                Paste Multiple SMS
              </Button>
            </div>
          </div>

          <section className="content-fade-in overflow-hidden rounded-lg border border-line bg-card">
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-line text-xs tracking-wide text-muted uppercase">
                  <tr>
                    <th scope="col" className="px-4 py-3 font-medium">
                      Child
                    </th>
                    <th scope="col" className="px-4 py-3 font-medium">
                      Parent
                    </th>
                    <th scope="col" className="px-4 py-3 font-medium">
                      Route / van
                    </th>
                    <th scope="col" className="px-4 py-3 font-medium">
                      Status
                    </th>
                    <th scope="col" className="px-4 py-3 text-right font-medium">
                      Balance
                    </th>
                    <th scope="col" className="px-4 py-3 text-right font-medium">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {filtered.map((child) => {
                    const unpaid = child.paymentStatus !== "paid";
                    return (
                      <tr key={child.id} className="hover:bg-background/60">
                        <td className="px-4 py-3">
                          <p className="font-medium text-foreground">
                            {child.fullName}
                          </p>
                          <p className="text-xs text-muted">
                            {child.schoolName} · {child.grade ?? "No grade"}
                          </p>
                          <p className="mt-0.5 font-mono text-[11px] text-muted">
                            {child.paymentCode ?? "No code"} ·{" "}
                            {child.billingCycle === "monthly"
                              ? "Monthly"
                              : "Termly"}
                          </p>
                        </td>
                        <td className="px-4 py-3">
                          <p className="text-foreground">
                            {child.parent.fullName}
                          </p>
                          <p className="text-xs text-muted">
                            {child.parent.phone}
                          </p>
                        </td>
                        <td className="px-4 py-3">
                          <p className="text-foreground">
                            {child.routeName ?? "Unassigned"}
                          </p>
                          <p className="text-xs text-muted">
                            {child.vanRegistration ?? "No van"}
                          </p>
                        </td>
                        <td className="px-4 py-3">
                          <PaymentStatusBadge status={child.paymentStatus} />
                        </td>
                        <td className="px-4 py-3 text-right font-medium tabular-nums text-foreground">
                          {formatKes(child.balanceKes)}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-center justify-end gap-1.5">
                            {unpaid ? (
                              <ReminderButton
                                child={child}
                                onRetry={(id) => void handleRetrySms(id)}
                              />
                            ) : null}
                            {unpaid ? (
                              <Button
                                size="sm"
                                variant="secondary"
                                onClick={() => setRequestChild(child)}
                              >
                                <Smartphone className="h-3.5 w-3.5" />
                                Request
                              </Button>
                            ) : null}
                            {unpaid ? (
                              <Button
                                size="sm"
                                variant="secondary"
                                onClick={() => setPaymentChild(child)}
                              >
                                <Wallet className="h-3.5 w-3.5" />
                                Pay
                              </Button>
                            ) : null}
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() =>
                                setChildModal({ open: true, child })
                              }
                              aria-label={`Edit ${child.fullName}`}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => openDeleteDialog(child)}
                              aria-label={`Delete ${child.fullName}`}
                              className="text-overdue hover:bg-overdue/10 hover:text-overdue"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="divide-y divide-line md:hidden">
              {filtered.map((child) => {
                const unpaid = child.paymentStatus !== "paid";
                return (
                  <article key={child.id} className="p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3">
                        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-background text-xs font-semibold text-muted">
                          {initials(child.fullName)}
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-foreground">
                            {child.fullName}
                          </p>
                          <p className="text-xs text-muted">
                            {child.schoolName} · {child.grade ?? "No grade"}
                          </p>
                          <p className="mt-1 text-xs text-muted">
                            {child.parent.fullName} · {child.parent.phone}
                          </p>
                        </div>
                      </div>
                      <PaymentStatusBadge status={child.paymentStatus} />
                    </div>
                    <div className="mt-3 flex items-center justify-between rounded-md bg-background px-3 py-2">
                      <div>
                        <p className="text-[11px] text-muted">Balance</p>
                        <p className="text-sm font-semibold tabular-nums text-foreground">
                          {formatKes(child.balanceKes)}
                        </p>
                      </div>
                      <div className="text-right">
                        <p className="text-[11px] text-muted">Route</p>
                        <p className="text-xs font-medium text-foreground">
                          {child.routeName ?? "Unassigned"}
                        </p>
                      </div>
                    </div>
                    <div className="mt-2 flex items-center justify-between text-[11px] text-muted">
                      <span className="font-mono">
                        {child.paymentCode ?? "No code"}
                      </span>
                      <span>
                        {child.billingCycle === "monthly"
                          ? "Monthly"
                          : "Termly"}
                        {child.nextDueDate ? ` · due ${child.nextDueDate}` : ""}
                      </span>
                    </div>
                    <div className="mt-3 grid grid-cols-2 gap-2">
                      {unpaid ? (
                        <ReminderButton
                          child={child}
                          onRetry={(id) => void handleRetrySms(id)}
                        />
                      ) : null}
                      {unpaid ? (
                        <Button
                          size="sm"
                          variant="secondary"
                          className="w-full"
                          onClick={() => setRequestChild(child)}
                        >
                          <Smartphone className="h-3.5 w-3.5" />
                          Request
                        </Button>
                      ) : null}
                      {unpaid ? (
                        <Button
                          size="sm"
                          variant="secondary"
                          className="w-full"
                          onClick={() => setPaymentChild(child)}
                        >
                          <Wallet className="h-3.5 w-3.5" />
                          Pay
                        </Button>
                      ) : null}
                      <Button
                        size="sm"
                        variant="secondary"
                        className="w-full"
                        onClick={() => setChildModal({ open: true, child })}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        Edit
                      </Button>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() => openDeleteDialog(child)}
                        className="w-full text-overdue hover:bg-overdue/10 hover:text-overdue"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Delete
                      </Button>
                    </div>
                  </article>
                );
              })}
            </div>

            {filtered.length === 0 ? (
              <div className="px-4 py-12 text-center">
                <p className="text-sm font-medium text-foreground">
                  No children match these filters
                </p>
                <p className="mt-1 text-xs text-muted">
                  Try a different search, status or route.
                </p>
              </div>
            ) : null}
          </section>

          <p className="text-xs text-muted">
            Showing {filtered.length} of {records.length} children.
          </p>
        </>
      ) : null}

      {!isLoading && inbox.length > 0 ? (
        <section className="rounded-lg border border-line bg-card">
          <div className="flex items-center justify-between border-b border-line px-4 py-3">
            <div>
              <h2 className="text-sm font-semibold text-foreground">
                M-Pesa inbox
              </h2>
              <p className="text-xs text-muted">
                Paybill/Till callbacks received from Safaricom
              </p>
            </div>
            <Badge tone="neutral">{inbox.length}</Badge>
          </div>
          <ul className="divide-y divide-line">
            {inbox.map((entry) => (
              <li
                key={entry.id}
                className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-xs"
              >
                <div className="min-w-0 flex-1">
                  <p className="font-medium break-all text-foreground">
                    {formatKes(entry.amount_kes ?? 0)} ·{" "}
                    {entry.receipt_number ?? "No receipt"}
                  </p>
                  <p className="break-all text-muted">
                    {entry.phone ?? "Unknown phone"} ·{" "}
                    {entry.account_reference ?? "No account"} ·{" "}
                    {formatDateTime(entry.created_at)}
                  </p>
                  {entry.note ? (
                    <p className="break-words text-muted">{entry.note}</p>
                  ) : null}
                </div>
                <div className="flex items-center gap-2">
                  <Badge
                    tone={
                      entry.allocation_status === "allocated"
                        ? "paid"
                        : entry.allocation_status === "unallocated"
                          ? "due"
                          : entry.allocation_status === "failed"
                            ? "overdue"
                            : "neutral"
                    }
                  >
                    {entry.allocation_status}
                  </Badge>
                  {entry.allocation_status !== "allocated" ? (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => setAssignTarget(entry)}
                    >
                      Assign
                    </Button>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {childModal.open ? (
        <ChildModal
          key={childModal.child?.id ?? "new"}
          child={childModal.child}
          routes={routeOptions}
          parents={parentOptions.filter(
            (parent) =>
              records.some((item) => item.parentId === parent.id) ||
              parent.id === childModal.child?.parent.id,
          )}
          nextCode={nextPaymentCode(records)}
          onClose={() => setChildModal({ open: false, child: null })}
          onSave={handleSaveChild}
        />
      ) : null}
      {importOpen && operator ? (
        <CsvImportModal
          operatorId={operator.id}
          routes={routeOptions}
          parents={parentOptions}
          existingChildren={records}
          onClose={() => setImportOpen(false)}
          onImported={async (message) => {
            const supabase = createClient();
            const [childList, parentList] = await Promise.all([
              getChildren(supabase, operator.id),
              getParents(supabase, operator.id),
            ]);
            setRecords(childList);
            setParentOptions(parentList);
            setImportOpen(false);
            setNotice(message);
          }}
        />
      ) : null}
      {statementOpen && operator ? (
        <MpesaStatementModal
          operatorId={operator.id}
          parents={parentOptions}
          existingChildren={records}
          onClose={() => setStatementOpen(false)}
          onImported={async (message) => {
            const supabase = createClient();
            setRecords(await getChildren(supabase, operator.id));
            setStatementOpen(false);
            setNotice(message);
          }}
        />
      ) : null}
      {pasteOpen && operator ? (
        <SmsPasteModal
          operatorId={operator.id}
          records={records}
          onClose={() => setPasteOpen(false)}
          onRecorded={async (message) => {
            const supabase = createClient();
            setRecords(await getChildren(supabase, operator.id));
            setPasteOpen(false);
            setNotice(message);
          }}
        />
      ) : null}
      {operator && (paymentChild || bulkOpen) ? (
        <PaymentModal
          key={bulkOpen ? "bulk-paste" : paymentChild!.id}
          child={paymentChild ?? null}
          records={records}
          defaultTab={bulkOpen ? "bulk" : "single"}
          onClose={() => {
            setPaymentChild(null);
            setBulkOpen(false);
          }}
          onSave={handleSavePayment}
          onBulkComplete={handleBulkComplete}
        />
      ) : null}
      {requestChild ? (
        <RequestPaymentModal
          key={`request-${requestChild.id}`}
          child={requestChild}
          onClose={() => setRequestChild(null)}
        />
      ) : null}
      {upgrade ? (
        <UpgradePrompt prompt={upgrade} onClose={() => setUpgrade(null)} />
      ) : null}
      {assignTarget ? (
        <AssignPaymentModal
          key={assignTarget.id}
          entry={assignTarget}
          records={records}
          onClose={() => setAssignTarget(null)}
          onAssigned={async (message) => {
            const supabase = createClient();
            if (operator) {
              const [childList, inboxList] = await Promise.all([
                getChildren(supabase, operator.id),
                getMpesaInbox(supabase, operator.id),
              ]);
              setRecords(childList);
              setInbox(inboxList);
            }
            setAssignTarget(null);
            setNotice(message);
          }}
        />
      ) : null}
      {cleanupOpen ? (
        <Modal
          open
          onClose={() => setCleanupOpen(false)}
          title="Clean up parent contacts"
          description="This cannot be undone."
        >
          <div className="space-y-4">
            <p className="text-sm leading-6 text-foreground">
              Remove {orphanParents.length} parent contact
              {orphanParents.length === 1 ? "" : "s"} that no longer have any
              children?
            </p>
            <ul className="max-h-40 divide-y divide-line overflow-y-auto rounded-md border border-line text-xs">
              {orphanParents.map((parent) => (
                <li
                  key={parent.id}
                  className="flex items-center justify-between gap-2 px-3 py-2"
                >
                  <span className="font-medium text-foreground">
                    {parent.full_name}
                  </span>
                  <span className="text-muted">{parent.phone}</span>
                </li>
              ))}
            </ul>
            <div className="flex flex-col-reverse gap-2 border-t border-line pt-4 sm:flex-row sm:justify-end">
              <Button
                variant="secondary"
                onClick={() => setCleanupOpen(false)}
                disabled={cleaning}
              >
                Cancel
              </Button>
              <Button
                variant="danger"
                onClick={() => void handleCleanupParents()}
                disabled={cleaning}
              >
                {cleaning ? "Removing..." : "Remove contacts"}
              </Button>
            </div>
          </div>
        </Modal>
      ) : null}

      {deleteTarget ? (
        <Modal
          open
          onClose={() => setDeleteTarget(null)}
          title="Delete child record"
          description="This cannot be undone."
        >
          <div className="space-y-4">
            <p className="text-sm leading-6 text-foreground">
              Delete{" "}
              <span className="font-medium">{deleteTarget.fullName}</span>?
            </p>
            <p className="text-xs leading-5 text-muted">
              {deleteSiblingCount === 0
                ? `Their parent contact ${deleteTarget.parent.fullName} has no other children, so it will be deleted too. All payments for this child will be removed.`
                : `Their parent contact ${deleteTarget.parent.fullName} has ${deleteSiblingCount} other child record(s). Only this child will be removed unless you choose otherwise.`}
            </p>
            {deleteSiblingCount > 0 ? (
              <label className="flex items-start gap-2 rounded-md border border-overdue/20 bg-overdue/5 px-3 py-2 text-xs text-foreground">
                <input
                  type="checkbox"
                  checked={deleteParentToo}
                  onChange={(event) =>
                    setDeleteParentToo(event.target.checked)
                  }
                  className="mt-0.5 h-4 w-4 accent-overdue"
                />
                <span>
                  Also delete the parent contact and its {deleteSiblingCount}{" "}
                  other child record(s). Their payments will be removed too.
                </span>
              </label>
            ) : null}
            <div className="flex flex-col-reverse gap-2 border-t border-line pt-4 sm:flex-row sm:justify-end">
              <Button
                variant="secondary"
                onClick={() => setDeleteTarget(null)}
                disabled={deleting}
              >
                Cancel
              </Button>
              <Button
                variant="danger"
                onClick={() => void handleDelete()}
                disabled={deleting}
              >
                {deleting ? "Deleting..." : "Delete"}
              </Button>
            </div>
          </div>
        </Modal>
      ) : null}
    </div>
  );
}
