"use client";

import { useEffect, useState, type FormEvent } from "react";
import { CheckCircle2 } from "lucide-react";
import type { ChildRecord } from "@/types";
import type { StkPushResponse } from "@/lib/mpesa";
import { formatKes } from "@/lib/format";
import { createClient } from "@/lib/supabase/client";
import { notifyPaymentsChanged } from "@/lib/events";
import { getChildren } from "@/lib/queries";
import { useOperator } from "@/components/providers/operator-provider";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";

export function TestMpesaModal({ onClose }: { onClose: () => void }) {
  const { operator } = useOperator();
  const [children, setChildren] = useState<ChildRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [childId, setChildId] = useState("");
  const [amount, setAmount] = useState("");
  const [channel, setChannel] = useState<"paybill" | "till">("paybill");
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<StkPushResponse | null>(null);

  useEffect(() => {
    if (!operator) return;
    const operatorId = operator.id;
    let cancelled = false;

    async function load() {
      try {
        const list = await getChildren(createClient(), operatorId);
        if (!cancelled) {
          setChildren(list);
          const first = list.find((child) => child.balanceKes > 0) ?? list[0];
          if (first) {
            setChildId(first.id);
            setAmount(String(first.balanceKes));
          }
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
  }, [operator]);

  const selectedChild = children.find((child) => child.id === childId) ?? null;

  function handleChildChange(value: string) {
    setChildId(value);
    const child = children.find((item) => item.id === value);
    if (child) setAmount(String(child.balanceKes));
    setResult(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    setResult(null);
    try {
      const response = await fetch("/api/mpesa/stk-push", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          childId,
          amountKes: Number(amount),
          channel,
        }),
      });
      const payload = (await response.json().catch(() => null)) as
        | (StkPushResponse & { error?: string })
        | null;
      if (!response.ok || !payload) {
        throw new Error(
          payload?.error ?? `Request failed (${response.status}).`,
        );
      }
      setResult(payload);
      setChildren((previous) =>
        previous.map((child) =>
          child.id === childId
            ? {
                ...child,
                balanceKes:
                  payload.allocation.remainingBalanceKes ?? child.balanceKes,
                paymentStatus:
                  (payload.allocation.remainingBalanceKes ?? 0) === 0
                    ? "paid"
                    : "partial",
              }
            : child,
        ),
      );
      notifyPaymentsChanged();
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Could not simulate the payment.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title="Test M-Pesa"
      description="Simulate a Paybill or Till payment and watch the ledger and SMS receipt."
    >
      {loading ? (
        <p className="text-sm text-muted">Loading children...</p>
      ) : children.length === 0 ? (
        <p className="rounded-md border border-dashed border-line px-3 py-6 text-center text-xs text-muted">
          Register a child first, then come back to simulate a payment.
        </p>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <Field label="Child" htmlFor="test-child">
            <Select
              id="test-child"
              value={childId}
              onChange={(event) => handleChildChange(event.target.value)}
            >
              {children.map((child) => (
                <option key={child.id} value={child.id}>
                  {child.fullName} · {child.paymentCode ?? "No code"} ·{" "}
                  {formatKes(child.balanceKes)} due
                </option>
              ))}
            </Select>
          </Field>

          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Amount (KES)" htmlFor="test-amount">
              <Input
                id="test-amount"
                type="number"
                min={1}
                step={50}
                value={amount}
                onChange={(event) => setAmount(event.target.value)}
                required
              />
            </Field>
            <Field label="Channel" htmlFor="test-channel">
              <Select
                id="test-channel"
                value={channel}
                onChange={(event) =>
                  setChannel(event.target.value as "paybill" | "till")
                }
              >
                <option value="paybill">Paybill</option>
                <option value="till">Till (Buy Goods)</option>
              </Select>
            </Field>
          </div>

          <div className="flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="secondary"
              onClick={() =>
                selectedChild &&
                setAmount(String(Math.ceil(selectedChild.balanceKes / 2)))
              }
              disabled={!selectedChild}
            >
              Half balance
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={() =>
                selectedChild && setAmount(String(selectedChild.balanceKes))
              }
              disabled={!selectedChild}
            >
              Full balance
            </Button>
          </div>

          {error ? (
            <p className="rounded-md border border-overdue/20 bg-overdue/5 px-3 py-2 text-xs text-overdue">
              {error}
            </p>
          ) : null}

          {result ? (
            <div className="rounded-md border border-paid/20 bg-paid/5 p-3 text-xs">
              <p className="flex items-center gap-1.5 font-medium text-paid">
                <CheckCircle2 className="h-4 w-4" />
                Payment accepted
              </p>
              <dl className="mt-2 space-y-1 text-foreground">
                <div className="flex justify-between gap-2">
                  <dt className="text-muted">Child</dt>
                  <dd>{result.allocation.childName}</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-muted">Receipt</dt>
                  <dd className="font-mono">
                    {result.allocation.receiptCode}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-muted">Remaining</dt>
                  <dd className="tabular-nums">
                    {formatKes(result.allocation.remainingBalanceKes ?? 0)}
                  </dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-muted">Receipt SMS</dt>
                  <dd>
                    {result.allocation.smsError ??
                      result.allocation.smsStatus ??
                      "none"}
                  </dd>
                </div>
              </dl>
              <p className="mt-2 text-[11px] text-muted">
                Check SMS Logs to see the logged receipt.
              </p>
            </div>
          ) : null}

          <div className="flex justify-end gap-2 border-t border-line pt-4">
            <Button variant="secondary" onClick={onClose}>
              Close
            </Button>
            <Button type="submit" disabled={submitting || !childId}>
              {submitting ? "Sending..." : "Simulate payment"}
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
}
