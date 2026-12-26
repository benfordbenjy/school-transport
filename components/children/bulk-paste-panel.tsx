"use client";

import { useCallback, useMemo, useState } from "react";
import {
  ClipboardPaste,
  Send,
  Check,
  AlertCircle,
  Loader2,
} from "lucide-react";
import { formatKes } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Field, Textarea } from "@/components/ui/field";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

interface MatchedChild {
  id: string;
  fullName: string;
  parentId: string;
  paymentCode: string | null;
}

interface BulkPreviewRow {
  receipt_code: string | null;
  amount_kes: number | null;
  sender_name: string | null;
  sender_phone: string | null;
  account_ref: string | null;
  paid_at: string | null;
  recognized: boolean;
  warning: string | null;
  matchStatus: "matched" | "multiple_siblings" | "unmatched" | "duplicate";
  duplicate: boolean;
  suggestedChildId: string | null;
  siblingOptions: MatchedChild[];
}

interface BulkPreviewResponse {
  mode: "preview";
  rows: BulkPreviewRow[];
  summary: {
    total: number;
    recognized: number;
    unrecognized: number;
    matched: number;
    multipleSiblings: number;
    unmatched: number;
    duplicates: number;
    selectable: number;
    totalAmountKes: number;
  };
  smsQuota: { used: number; limit: number; remaining: number };
  children: MatchedChild[];
}

interface BulkCommitResponse {
  mode: "commit";
  recorded: number;
  totalAmountKes: number;
  smsSent: number;
  smsSkippedQuota: number;
  smsSkippedQuotaRows: Array<{
    receipt_code: string;
    childName: string;
    amountKes: number;
  }>;
  duplicates: number;
  skipped: number;
  smsQuotaExceeded: boolean;
  results: Array<{
    receipt_code: string | null;
    childId: string | null;
    childName: string | null;
    amountKes: number;
    status: "recorded" | "duplicate" | "skipped" | "sms_skipped";
    smsSuccess: boolean;
    smsError: string | null;
  }>;
}

function matchStatusLabel(status: BulkPreviewRow["matchStatus"]): string {
  switch (status) {
    case "matched":
      return "Matched";
    case "multiple_siblings":
      return "Multiple Siblings";
    case "unmatched":
      return "Unmatched";
    case "duplicate":
      return "Duplicate";
    default:
      return "Unmatched";
  }
}

function matchStatusTone(status: BulkPreviewRow["matchStatus"]): "paid" | "due" | "neutral" | "overdue" {
  switch (status) {
    case "matched":
      return "paid";
    case "multiple_siblings":
      return "due";
    case "duplicate":
      return "overdue";
    default:
      return "neutral";
  }
}

function ChildPicker({
  options,
  value,
  onChange,
  disabled = false,
}: {
  options: MatchedChild[];
  value: string | null;
  onChange: (id: string | null) => void;
  disabled?: boolean;
}) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);

  const filtered = useMemo(
    () =>
      options.filter(
        (child) =>
          child.fullName.toLowerCase().includes(query.toLowerCase()) ||
          (child.paymentCode ?? "").toLowerCase().includes(query.toLowerCase()),
      ),
    [options, query],
  );

  return (
    <div className="relative w-full" role="listbox">
      <Field label="Child" htmlFor="bulk-child-picker" hint="Search by name or payment code.">
        <div className="relative w-full">
          <input
            id="bulk-child-picker"
            type="text"
            value={value ? options.find((o) => o.id === value)?.fullName ?? "" : query === "" ? "" : query}
            onChange={(event) => {
              setQuery(event.target.value);
              setOpen(true);
            }}
            onFocus={() => setOpen(true)}
            onBlur={() => setOpen(false)}
            disabled={disabled || options.length === 0}
            readOnly={value !== null}
            className={cn(
              "w-full rounded-md border border-line bg-card px-3 text-sm text-foreground placeholder:text-muted/60 focus:border-paid focus:ring-2 focus:ring-paid/20 focus:outline-none h-12 md:h-10 cursor-pointer",
              disabled ? "bg-background/50 cursor-not-allowed" : "",
            )}
            placeholder={value ? "" : "Select a child…"}
          />
          {value ? (
            <button
              type="button"
              onClick={() => {
                onChange(null);
                setOpen(false);
                setQuery("");
              }}
              disabled={disabled}
              className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-muted hover:text-foreground disabled:opacity-50 disabled:pointer-events-none"
              aria-label="Clear selection"
            >
              <AlertCircle className="h-3.5 w-3.5" />
            </button>
          ) : null}
          {!disabled && options.length > 0 && open ? (
            <div
              className="absolute z-20 w-full mt-1 rounded-md border border-line bg-card shadow-sm max-h-60 overflow-y-auto"
            >
              <div className="px-2 py-1.5 text-xs font-medium text-muted bg-background/50 border-b border-line">
                {filtered.length === 0 ? "No matching children" : `${filtered.length} child${filtered.length === 1 ? "" : "ren"}`}
              </div>
              {filtered.map((child) => (
                <button
                  key={child.id}
                  type="button"
                  onClick={() => {
                    onChange(child.id);
                    setOpen(false);
                    setQuery(child.fullName);
                  }}
                  disabled={disabled}
                  className={cn(
                    "w-full flex items-center justify-between px-3 py-2 text-sm transition-colors",
                    disabled ? "text-muted/50" : "text-foreground hover:bg-background",
                  )}
                >
                  <span className="truncate">
                    {child.fullName}
                    {child.paymentCode ? ` · ${child.paymentCode}` : ""}
                  </span>
                  <Check className={cn("h-3.5 w-3.5", value === child.id ? "text-paid" : "text-muted")} />
                </button>
              ))}
              {filtered.length === 0 ? (
                <div className="px-3 py-2 text-xs text-muted">No matching children.</div>
              ) : null}
            </div>
          ) : null}
        </div>
      </Field>
    </div>
  );
}

export function BulkPastePanel({
  records,
  onComplete,
}: {
  records: Array<{
    id: string;
    fullName: string;
    parentId: string;
    balanceKes: number;
    paymentCode: string | null;
  }>;
  onComplete: (message: string) => Promise<void>;
}) {
  const [text, setText] = useState("");
  const [preview, setPreview] = useState<BulkPreviewResponse | null>(null);
  const [commitResult, setCommitResult] = useState<BulkCommitResponse | null>(
    null,
  );
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [childSelections, setChildSelections] = useState<Map<number, string>>(
    new Map(),
  );

  const allChildren: MatchedChild[] = useMemo(
    () =>
      records.map((child) => ({
        id: child.id,
        fullName: child.fullName,
        parentId: child.parentId,
        paymentCode: child.paymentCode,
      })),
    [records],
  );

  const rows = useMemo(() => preview?.rows ?? [], [preview]);
  const summary = preview?.summary ?? {
    total: 0,
    recognized: 0,
    unrecognized: 0,
    matched: 0,
    multipleSiblings: 0,
    unmatched: 0,
    duplicates: 0,
    selectable: 0,
    totalAmountKes: 0,
  };
  const smsQuota = preview?.smsQuota;

  const toggleRow = useCallback((index: number) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(index)) next.delete(index);
      else next.add(index);
      return next;
    });
  }, []);

  const setRowChild = useCallback((index: number, childId: string | null) => {
    setChildSelections((prev) => {
      const next = new Map(prev);
      if (childId === null) next.delete(index);
      else next.set(index, childId);
      return next;
    });
  }, []);

  const committableRows = useMemo(() => {
    return rows.filter((row, index) => {
      if (!selected.has(index)) return false;
      if (row.duplicate) return false;
      if (!row.recognized) return false;
      if (!row.amount_kes || row.amount_kes <= 0) return false;
      const childId = childSelections.get(index) ?? row.suggestedChildId ?? null;
      return Boolean(childId);
    });
  }, [rows, selected, childSelections]);

  const readyAmount = committableRows.reduce(
    (sum, row) => sum + (row.amount_kes ?? 0),
    0,
  );

  const handleParse = async () => {
    setError(null);
    setCommitResult(null);
    setSelected(new Set());
    setChildSelections(new Map());
    setLoading(true);
    try {
      const response = await fetch("/api/payments/bulk-paste", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "preview", text }),
      });
      const payload = (await response.json()) as BulkPreviewResponse;
      if (!response.ok) {
        throw new Error(
          (payload as { error?: string }).error ?? `Preview failed (${response.status}).`,
        );
      }
      setPreview(payload);
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Could not preview messages.",
      );
    } finally {
      setLoading(false);
    }
  };

  const handleCommit = async () => {
    if (committableRows.length === 0) return;
    setError(null);
    setSubmitting(true);
    try {
      const items = committableRows.map((row) => {
        const index = rows.indexOf(row);
        const childId = childSelections.get(index) ?? row.suggestedChildId ?? null;
        return {
          receipt_code: row.receipt_code ?? "",
          childId,
          include: true,
        };
      });

      const response = await fetch("/api/payments/bulk-paste", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mode: "commit", text, items }),
      });
      const payload = (await response.json()) as BulkCommitResponse;
      if (!response.ok) {
        throw new Error(
          (payload as { error?: string }).error ?? `Commit failed (${response.status}).`,
        );
      }
      setCommitResult(payload);
      await onComplete(
        `Recorded ${payload.recorded} payment(s) (KES ${formatKes(payload.totalAmountKes)}). ${
          payload.smsSent > 0 ? `${payload.smsSent} receipt SMS sent.` : ""
        }${payload.smsSkippedQuota > 0 ? ` ${payload.smsSkippedQuota} receipt SMS skipped (monthly quota reached).` : ""}`,
      );
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Could not record payments.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const rowOptionsFor = (index: number): MatchedChild[] => {
    const row = rows[index];
    if (row.matchStatus === "multiple_siblings") return row.siblingOptions;
    return allChildren;
  };

  if (commitResult) {
    return (
      <div className="space-y-4">
        <div
          className={cn(
            "rounded-md border px-4 py-3 text-sm",
            commitResult.smsQuotaExceeded
              ? "border-due/20 bg-due/5 text-due"
              : "border-paid/20 bg-paid/10 text-paid",
          )}
        >
          <div className="flex items-start gap-3">
            <div className="shrink-0">
              {commitResult.smsQuotaExceeded ? (
                <AlertCircle className="h-5 w-5" />
              ) : (
                <Check className="h-5 w-5" />
              )}
            </div>
            <div className="text-due">
              <p className="font-semibold text-foreground">
                Bulk paste complete
              </p>
              <p className="text-xs text-muted">
                {commitResult.recorded} payment(s) recorded ·{" "}
                {formatKes(commitResult.totalAmountKes)} total · {commitResult.smsSent} receipt SMS sent
                {commitResult.smsSkippedQuota > 0 ? ` · ${commitResult.smsSkippedQuota} skipped (quota)` : ""}
                {commitResult.smsQuotaExceeded
                  ? " — monthly SMS quota exceeded; remaining receipts were not sent."
                  : "."}
              </p>
              {commitResult.smsSkippedQuotaRows.length > 0 ? (
                <ul className="mt-2 text-xs text-muted space-y-0.5">
                  {commitResult.smsSkippedQuotaRows.map((row) => (
                    <li key={row.receipt_code}>
                      {row.receipt_code} → {row.childName} ({formatKes(row.amountKes)}) SMS skipped
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
          </div>
        </div>
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={() => setCommitResult(null)}>
            Close
          </Button>
          <Button onClick={() => setCommitResult(null)}>Done</Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {error ? (
        <p className="rounded-md border border-overdue/20 bg-overdue/5 px-3 py-2 text-sm text-overdue">
          {error}
        </p>
      ) : null}

      <Field
        label="M-Pesa confirmation messages"
        htmlFor="bulk-paste-text"
        hint="Paste one or more M-Pesa confirmation SMS messages. Separate by blank lines, newlines, or paste back-to-back."
      >
        <Textarea
          id="bulk-paste-text"
          rows={10}
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder="QGH4X7T2AB Confirmed. You have received Ksh1,500.00 from 254712345678 - WANJIKU KAMAU on 8/12/26 at 10:12 AM.\n\nQGH4X7T2AC Confirmed. Ksh2,000.00 paid to SCHOOL LTD (Paybill 123456, Account CH-001) from 254798765432 - PETER KIMANI on 8/12/26 at 10:15 AM."
        />
      </Field>

      <div className="flex items-center justify-between gap-2 sm:justify-start">
        <Button
          onClick={handleParse}
          disabled={loading || text.trim().length === 0}
        >
          {loading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" /> Parsing…
            </>
          ) : (
            <>
              <ClipboardPaste className="h-4 w-4" /> Parse &amp; Preview
            </>
          )}
        </Button>
        {!preview && text.trim().length > 0 ? (
          <Button variant="secondary" onClick={() => setText("")}>
            Clear
          </Button>
        ) : null}
      </div>

      {!preview ? null : (
        <>
          <div className="flex items-center justify-between gap-2">
            <div className="text-sm font-semibold text-foreground">
              Review {summary?.total ?? 0} parsed message(s)
            </div>
            <Badge tone="neutral">
              {summary?.recognized ?? 0} recognized
            </Badge>
            {((summary?.unrecognized ?? 0) > 0) && (
              <Badge tone="neutral">
                {summary.unrecognized} unrecognized
              </Badge>
            )}
          </div>

          <div className="rounded-lg border border-line bg-card overflow-hidden">
            {/* Desktop table */}
            <table className="w-full text-sm hidden md:block">
              <thead className="border-b border-line bg-background/50 text-xs tracking-wide text-muted uppercase">
                <tr>
                  <th scope="col" className="px-4 py-3 w-10"></th>
                  <th scope="col" className="px-4 py-3 font-medium">Receipt</th>
                  <th scope="col" className="px-4 py-3 font-medium text-right">Amount</th>
                  <th scope="col" className="px-4 py-3 font-medium">Sender / Account</th>
                  <th scope="col" className="px-4 py-3 font-medium">Match</th>
                  <th scope="col" className="px-4 py-3 font-medium text-right">Assign child</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.map((row, index) => {
                  const isSelected = selected.has(index);
                  const childId = childSelections.get(index) ?? row.suggestedChildId ?? null;
                  const options = rowOptionsFor(index);
                  const isDuplicate = row.duplicate;
                  const committable =
                    isSelected &&
                    !isDuplicate &&
                    row.recognized &&
                    Boolean(row.amount_kes && row.amount_kes > 0) &&
                    Boolean(childId);
                  return (
                    <tr
                      key={index}
                      className={cn(
                        "hover:bg-background/60 transition-colors",
                        isSelected ? "bg-paid/10" : "",
                        isDuplicate ? "bg-overdue/5" : "",
                      )}
                    >
                      <td className="px-4 py-3">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleRow(index)}
                          disabled={isDuplicate || !row.recognized || !row.amount_kes}
                          className="h-4 w-4 accent-paid rounded"
                        />
                      </td>
                      <td className="px-4 py-3 font-mono text-[11px] text-foreground">
                        {row.receipt_code ?? "—"}
                        {!row.recognized && row.warning ? (
                          <p className="mt-1 text-[10px] text-overdue">{row.warning}</p>
                        ) : null}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums">
                        {row.amount_kes ? formatKes(row.amount_kes) : "—"}
                      </td>
                      <td className="px-4 py-3 text-sm">
                        <div>
                          {row.sender_name ? (
                            <p className="font-medium text-foreground">{row.sender_name}</p>
                          ) : null}
                          <p className="text-[11px] text-muted">
                            {row.sender_phone ?? row.account_ref ?? "No sender"}
                          </p>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <Badge tone={matchStatusTone(row.matchStatus)}>
                          {matchStatusLabel(row.matchStatus)}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right">
                        {!isDuplicate && row.recognized ? (
                          <ChildPicker
                            options={options}
                            value={childId ?? null}
                            onChange={(id) => setRowChild(index, id)}
                            disabled={committable}
                          />
                        ) : (
                          <span className="text-xs text-muted">
                            {isDuplicate ? "Already recorded" : "Select child to include"}
                          </span>
                        )}
                        {!childId && !isDuplicate && row.recognized && isSelected ? (
                          <p className="mt-1 text-[10px] text-overdue">
                            Select a child to include this row.
                          </p>
                        ) : null}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            {/* Mobile cards */}
            <div className="divide-y divide-line md:hidden">
              {rows.map((row, index) => {
                const isSelected = selected.has(index);
                const childId = childSelections.get(index) ?? row.suggestedChildId ?? null;
                const options = rowOptionsFor(index);
                const isDuplicate = row.duplicate;
                const committable =
                  isSelected &&
                  !isDuplicate &&
                  row.recognized &&
                  Boolean(row.amount_kes && row.amount_kes > 0) &&
                  Boolean(childId);
                return (
                  <article
                    key={index}
                    className="p-4 hover:bg-background/60 transition-colors"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={isSelected}
                          onChange={() => toggleRow(index)}
                          disabled={isDuplicate || !row.recognized || !row.amount_kes}
                          className="h-4 w-4 accent-paid rounded shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="font-medium text-foreground truncate">
                            {row.receipt_code ?? "Unknown receipt"}
                          </p>
                          <p className="text-xs text-muted">
                            {row.sender_name ?? row.sender_phone ?? row.account_ref ?? "No sender details"}
                          </p>
                        </div>
                      </div>
                      <Badge tone={matchStatusTone(row.matchStatus)} className="shrink-0">
                        {matchStatusLabel(row.matchStatus)}
                      </Badge>
                    </div>
                    <div className="mt-3 grid grid-cols-2 gap-3 text-sm">
                      <div>
                        <p className="text-[11px] text-muted">Amount</p>
                        <p className="font-mono tabular-nums text-foreground">
                          {row.amount_kes ? formatKes(row.amount_kes) : "—"}
                        </p>
                      </div>
                      <div>
                        <p className="text-[11px] text-muted">Paid at</p>
                        <p className="text-[11px] text-muted">
                          {row.paid_at ? new Date(row.paid_at).toLocaleString("en-GB") : "—"}
                        </p>
                      </div>
                    </div>
                    {!row.recognized && row.warning ? (
                      <p className="mt-2 text-[10px] text-overdue">{row.warning}</p>
                    ) : null}
                    {!isDuplicate && row.recognized ? (
                      <ChildPicker
                        options={options}
                        value={childId ?? null}
                        onChange={(id) => setRowChild(index, id)}
                        disabled={committable}
                      />
                    ) : (
                      <p className="mt-2 text-xs text-muted">
                        {isDuplicate ? "Already recorded" : "Select child to include"}
                      </p>
                    )}
                    {!childId && !isDuplicate && row.recognized && isSelected ? (
                      <p className="mt-1 text-[10px] text-overdue">
                        Select a child to include this row.
                      </p>
                    ) : null}
                    <div className="mt-3 flex items-end justify-between gap-2">
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => toggleRow(index)}
                        disabled={isDuplicate || !row.recognized || !row.amount_kes}
                        className="h-4 w-4 accent-paid rounded"
                      />
                      <span className="text-right">
                        <span className="text-xs font-medium tabular-nums text-foreground">
                          {row.amount_kes ? formatKes(row.amount_kes) : "—"}
                        </span>
                        {isSelected && committable ? (
                          <span className="ml-2 text-[10px] text-paid">include</span>
                        ) : null}
                      </span>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>

          {summary && (
            <div className="rounded-lg border border-line bg-card p-4">
              <p className="text-xs font-semibold text-muted uppercase tracking-wide mb-1">
                Confirmation summary
              </p>
              <p className="text-sm text-foreground">
                {committableRows.length} payments ready ·
                Total KES {formatKes(readyAmount)} ·
                {summary.duplicates} duplicate skipped ·
                {committableRows.length} receipt SMS (remaining quota:{" "}
                {smsQuota?.remaining ?? 0})
              </p>
              {smsQuota && smsQuota.remaining === 0 ? (
                <p className="mt-1 text-xs text-overdue">
                  No remaining SMS quota this month. Payments will still be
                  recorded; receipt SMS messages will be skipped.
                </p>
              ) : null}
            </div>
          )}

          <div className="flex flex-col-reverse gap-2 border-t border-line pt-4 sm:flex-row sm:justify-end">
            <Button variant="secondary" onClick={() => setPreview(null)} disabled={submitting}>
              Cancel
            </Button>
            <Button
              onClick={handleCommit}
              disabled={
                submitting ||
                committableRows.length === 0 ||
                !preview
              }
            >
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" /> Recording…
                </>
              ) : (
                <>
                  <Send className="h-4 w-4" />
                  Record {committableRows.length} payment(s)
                </>
              )}
            </Button>
          </div>
        </>
      )}
    </div>
  );
}
