"use client";

import { useState, type FormEvent } from "react";
import { Inbox } from "lucide-react";
import type { ChildRecord } from "@/types";
import type { MpesaTransactionRow } from "@/types/database";
import { formatDateTime, formatKes } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Field, Select } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";

function lastNine(value: string): string {
  return value.replace(/\D/g, "").slice(-9);
}

export function AssignPaymentModal({
  entry,
  records,
  onClose,
  onAssigned,
}: {
  entry: MpesaTransactionRow;
  records: ChildRecord[];
  onClose: () => void;
  onAssigned: (message: string) => Promise<void>;
}) {
  const [childId, setChildId] = useState(() => {
    const entryKey = lastNine(entry.phone ?? "");
    const matching =
      entryKey.length === 9
        ? records.filter((child) => lastNine(child.parent.phone) === entryKey)
        : [];
    const candidates = matching.length > 0 ? matching : records;
    return [...candidates].sort((a, b) => b.balanceKes - a.balanceKes)[0]?.id ?? "";
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!childId) {
      setError("Choose a child first.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const response = await fetch("/api/payments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          childId,
          amountKes: entry.amount_kes ?? 0,
          channel: "mpesa",
          mpesaReceipt: entry.receipt_number ?? "",
          notes: "Assigned from M-Pesa inbox",
          inboxId: entry.id,
        }),
      });
      const payload = (await response.json().catch(() => null)) as {
        error?: string;
        smsError?: string | null;
        inboxError?: string | null;
      } | null;
      if (!response.ok) {
        throw new Error(payload?.error ?? `Request failed (${response.status}).`);
      }
      await onAssigned(
        payload?.inboxError
          ? `Payment recorded, but the inbox entry was not updated: ${payload.inboxError}`
          : payload?.smsError
            ? `Payment recorded. Receipt SMS failed: ${payload.smsError}`
            : "Payment assigned and receipt SMS queued.",
      );
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Could not assign the payment.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title="Assign M-Pesa payment"
      description="Match this callback to a child and record it."
    >
      <div className="space-y-4">
        {error ? (
          <p className="rounded-md border border-overdue/20 bg-overdue/5 px-3 py-2 text-xs text-overdue">
            {error}
          </p>
        ) : null}

        <div className="rounded-md border border-line bg-background/40 p-3 text-xs">
          <p className="flex items-center gap-1.5 font-medium text-foreground">
            <Inbox className="h-3.5 w-3.5" />
            {formatKes(entry.amount_kes ?? 0)} ·{" "}
            {entry.receipt_number ?? "No receipt"}
          </p>
          <p className="mt-1 break-all text-muted">
            {entry.phone ?? "Unknown phone"} ·{" "}
            {entry.account_reference ?? "No account"} ·{" "}
            {formatDateTime(entry.created_at)}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <Field label="Assign to child" htmlFor="assign-child">
            <Select
              id="assign-child"
              value={childId}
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
          <p className="text-xs leading-5 text-muted">
            The payment is recorded with the M-Pesa receipt and a receipt SMS
            is sent to the parent.
          </p>
          <div className="flex flex-col-reverse gap-2 border-t border-line pt-4 sm:flex-row sm:justify-end">
            <Button variant="secondary" onClick={onClose} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving || !childId}>
              {saving ? "Assigning..." : "Assign payment"}
            </Button>
          </div>
        </form>
      </div>
    </Modal>
  );
}
