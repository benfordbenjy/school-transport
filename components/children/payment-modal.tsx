"use client";

import { useState, type FormEvent } from "react";
import type { ChildRecord, PaymentChannel } from "@/types";
import { formatKes } from "@/lib/format";
import { Button } from "@/components/ui/button";
import { Field, Input, Select, Textarea } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";

export interface PaymentFormValues {
  childId: string;
  amountKes: number;
  channel: PaymentChannel;
  mpesaReceipt: string;
  notes: string;
}

export function PaymentModal({
  child,
  onClose,
  onSave,
}: {
  child: ChildRecord;
  onClose: () => void;
  onSave: (values: PaymentFormValues) => Promise<void>;
}) {
  const [amount, setAmount] = useState(String(child.balanceKes));
  const [channel, setChannel] = useState<PaymentChannel>("mpesa");
  const [receipt, setReceipt] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const amountKes = Number(amount);
    if (!Number.isFinite(amountKes) || amountKes <= 0) {
      setError("Enter an amount greater than zero.");
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await onSave({
        childId: child.id,
        amountKes,
        channel,
        mpesaReceipt: receipt.trim(),
        notes: notes.trim(),
      });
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
      title="Record a payment"
      description={`${child.fullName} · ${child.parent.fullName}`}
    >
      {error ? (
        <p className="mb-4 rounded-md border border-overdue/20 bg-overdue/5 px-3 py-2 text-xs text-overdue">
          {error}
        </p>
      ) : null}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="flex items-center justify-between rounded-md bg-background px-3 py-2.5 text-sm">
          <span className="text-muted">Outstanding balance</span>
          <span className="font-semibold tabular-nums text-foreground">
            {formatKes(child.balanceKes)}
          </span>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="Amount received (KES)" htmlFor="payment-amount">
            <Input
              id="payment-amount"
              type="number"
              min={1}
              step={50}
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              required
            />
          </Field>
          <Field label="Payment method" htmlFor="payment-channel">
            <Select
              id="payment-channel"
              value={channel}
              onChange={(event) =>
                setChannel(event.target.value as PaymentChannel)
              }
            >
              <option value="mpesa">M-Pesa</option>
              <option value="cash">Cash</option>
              <option value="bank_transfer">Bank transfer</option>
            </Select>
          </Field>
          <Field
            label="M-Pesa / receipt number"
            htmlFor="payment-receipt"
            hint="Optional for cash payments."
          >
            <Input
              id="payment-receipt"
              value={receipt}
              onChange={(event) => setReceipt(event.target.value)}
              placeholder="e.g. QGH4X7T2"
            />
          </Field>
          <Field label="Notes" htmlFor="payment-notes">
            <Textarea
              id="payment-notes"
              value={notes}
              onChange={(event) => setNotes(event.target.value)}
              placeholder="Optional"
            />
          </Field>
        </div>
        <div className="flex flex-col-reverse gap-2 border-t border-line pt-4 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" disabled={saving}>
            {saving ? "Recording..." : "Record payment"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
