"use client";

import { useMemo, useState, type FormEvent } from "react";
import { ClipboardPaste } from "lucide-react";
import type { ChildRecord } from "@/types";
import { splitEvenly } from "@/lib/billing";
import { formatKes } from "@/lib/format";
import { parseMpesaSms } from "@/lib/mpesa-sms";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Field, Select, Textarea } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";

function lastNine(value: string): string {
  return value.replace(/\D/g, "").slice(-9);
}

export function SmsPasteModal({
  operatorId,
  records,
  onClose,
  onRecorded,
}: {
  operatorId: string;
  records: ChildRecord[];
  onClose: () => void;
  onRecorded: (message: string) => Promise<void>;
}) {
  const [text, setText] = useState("");
  const [childId, setChildId] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const parsed = useMemo(() => parseMpesaSms(text), [text]);

  const suggestedChild = useMemo(() => {
    if (parsed.accountReference) {
      const byCode = records.find(
        (child) =>
          child.paymentCode?.toUpperCase() === parsed.accountReference,
      );
      if (byCode) return byCode;
    }
    if (parsed.phone) {
      const key = parsed.phone.slice(-9);
      const matching = records.filter(
        (child) => lastNine(child.parent.phone) === key,
      );
      if (matching.length > 0) {
        return [...matching].sort((a, b) => b.balanceKes - a.balanceKes)[0];
      }
    }
    return null;
  }, [parsed, records]);

  const effectiveChildId = childId || suggestedChild?.id || records[0]?.id || "";

  const selectedChild =
    records.find((child) => child.id === effectiveChildId) ?? null;
  const siblings = selectedChild
    ? records.filter((child) => child.parentId === selectedChild.parentId)
    : [];
  const matchedByCode = Boolean(
    parsed.accountReference &&
      records.some(
        (child) =>
          child.paymentCode?.toUpperCase() === parsed.accountReference,
      ),
  );
  const shouldSplit = Boolean(
    selectedChild && !matchedByCode && siblings.length > 1,
  );
  const splitPreview = shouldSplit
    ? splitEvenly(
        siblings.map((child) => ({
          childId: child.id,
          childName: child.fullName,
          balanceKes: child.balanceKes,
          feeKes: child.monthlyFeeKes,
        })),
        parsed.amountKes ?? 0,
      )
    : [];

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!effectiveChildId) {
      setError("Choose a child first.");
      return;
    }
    if (!parsed.receipt) {
      setError("Could not read the M-Pesa receipt code from that message.");
      return;
    }
    if (!parsed.amountKes || parsed.amountKes <= 0) {
      setError("Could not read the amount from that message.");
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const supabase = createClient();
      const { data: duplicates } = await supabase
        .from("payments")
        .select("id")
        .eq("operator_id", operatorId)
        .eq("mpesa_receipt", parsed.receipt)
        .limit(1);
      if ((duplicates ?? []).length > 0) {
        throw new Error(`Receipt ${parsed.receipt} is already recorded.`);
      }

      const response = await fetch("/api/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          childId: effectiveChildId,
          amountKes: parsed.amountKes,
          channel: "mpesa",
          mpesaReceipt: parsed.receipt,
          notes: "Recorded from M-Pesa SMS",
          splitEvenly: shouldSplit,
        }),
      });
      const payload = (await response.json().catch(() => null)) as {
        error?: string;
        smsError?: string | null;
        mode?: "split";
        splits?: Array<{
          childId: string;
          childName: string;
          amountKes: number;
        }>;
      } | null;
      if (!response.ok) {
        throw new Error(
          payload?.error ?? `Request failed (${response.status}).`,
        );
      }

      let message: string;
      if (payload?.mode === "split" && payload.splits) {
        const summary = payload.splits
          .map(
            (split) =>
              `${split.childName.split(" ")[0]} ${formatKes(split.amountKes)}`,
          )
          .join(", ");
        message = `${formatKes(parsed.amountKes)} split across ${payload.splits.length} children (${summary}) and receipt SMS queued.`;
      } else {
        message = `${formatKes(parsed.amountKes)} recorded for ${
          records.find((child) => child.id === effectiveChildId)?.fullName ??
          "the child"
        } and receipt SMS queued.`;
      }

      await onRecorded(
        payload?.smsError
          ? `Payment recorded. Receipt SMS failed: ${payload.smsError}`
          : message,
      );
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Could not record the payment.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title="Quick record from SMS"
      description="Paste the M-Pesa message and confirm - no typing of amounts or codes."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error ? (
          <p className="rounded-md border border-overdue/20 bg-overdue/5 px-3 py-2 text-xs text-overdue">
            {error}
          </p>
        ) : null}

        <Field
          label="M-Pesa SMS"
          htmlFor="sms-paste"
          hint="Works with till and Paybill confirmation messages."
        >
          <Textarea
            id="sms-paste"
            rows={4}
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder="e.g. QGH4X7T2 Confirmed. Ksh1,500.00 received from 254712345678 - WANJIKU KAMAU on 8/12/26 at 10:12 AM."
            required
          />
        </Field>

        {text.trim().length > 0 ? (
          <div className="grid grid-cols-2 gap-2 rounded-md border border-line bg-background/40 p-3 text-xs">
            <div>
              <p className="text-muted">Receipt</p>
              <p className="font-mono font-medium text-foreground">
                {parsed.receipt ?? "Not found"}
              </p>
            </div>
            <div>
              <p className="text-muted">Amount</p>
              <p className="font-medium tabular-nums text-foreground">
                {parsed.amountKes ? formatKes(parsed.amountKes) : "Not found"}
              </p>
            </div>
            <div>
              <p className="text-muted">Paying phone</p>
              <p className="font-medium text-foreground">
                {parsed.phone ?? "Not found"}
              </p>
            </div>
            <div>
              <p className="text-muted">Account / period</p>
              <p className="font-medium text-foreground">
                {parsed.accountReference ?? "No account"}
                {parsed.period ? ` · ${parsed.period}` : ""}
              </p>
            </div>
          </div>
        ) : null}

        <Field label="Record for child" htmlFor="sms-child">
          <Select
            id="sms-child"
            value={effectiveChildId}
            onChange={(event) => setChildId(event.target.value)}
          >
            {records.map((child) => (
              <option key={child.id} value={child.id}>
                {child.fullName} · {child.parent.fullName} ·{" "}
                {formatKes(child.balanceKes)} due
              </option>
            ))}
          </Select>
        </Field>

        {suggestedChild && !childId ? (
          <p className="text-xs text-muted">
            Suggested: {suggestedChild.fullName} (matched by{" "}
            {parsed.accountReference ? "payment code" : "parent phone"}).
          </p>
        ) : null}

        {shouldSplit ? (
          <div className="rounded-md border border-line bg-background/40 p-3 text-xs">
            <p className="font-medium text-foreground">
              Even split across {siblings.length} children
            </p>
            <ul className="mt-1 space-y-0.5">
              {splitPreview.map((split) => (
                <li
                  key={split.childId}
                  className="flex items-center justify-between gap-2 text-muted"
                >
                  <span>{split.childName}</span>
                  <span className="tabular-nums text-foreground">
                    {formatKes(split.amountKes)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        <div className="flex flex-col-reverse gap-2 border-t border-line pt-4 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" disabled={saving || !effectiveChildId}>
            <ClipboardPaste className="h-4 w-4" />
            {saving ? "Recording..." : "Record payment"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
