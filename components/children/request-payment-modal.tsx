"use client";

import { useEffect, useState, type FormEvent } from "react";
import {
  CheckCircle2,
  Clock3,
  Loader2,
  Smartphone,
  XCircle,
} from "lucide-react";
import type { ChildRecord } from "@/types";
import type {
  PaymentMethodRow,
  PaymentRequestStatus,
} from "@/types/database";
import type { StkInitResponse } from "@/lib/mpesa";
import { formatKes } from "@/lib/format";
import { createClient } from "@/lib/supabase/client";
import { notifyPaymentsChanged } from "@/lib/events";
import { useOperator } from "@/components/providers/operator-provider";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";

interface RequestState {
  id: string;
  status: PaymentRequestStatus;
  amountKes: number;
  phone: string;
  customerMessage: string | null;
  mpesaReceipt: string | null;
  resultDesc: string | null;
}

const statusCopy: Record<
  PaymentRequestStatus,
  { label: string; className: string }
> = {
  pending: { label: "Waiting for PIN", className: "text-due" },
  success: { label: "Paid", className: "text-paid" },
  failed: { label: "Failed", className: "text-overdue" },
  cancelled: { label: "Cancelled", className: "text-due" },
  timeout: { label: "Timed out", className: "text-due" },
};

export function RequestPaymentModal({
  child,
  onClose,
}: {
  child: ChildRecord;
  onClose: () => void;
}) {
  const { operator } = useOperator();
  const [amount, setAmount] = useState(String(child.balanceKes));
  const [methods, setMethods] = useState<PaymentMethodRow[]>([]);
  const [methodId, setMethodId] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [requestState, setRequestState] = useState<RequestState | null>(null);

  useEffect(() => {
    if (!operator) return;
    const operatorId = operator.id;
    let cancelled = false;

    async function load() {
      try {
        const supabase = createClient();
        const { data, error: loadError } = await supabase
          .from("payment_methods")
          .select("*")
          .eq("operator_id", operatorId)
          .eq("is_active", true)
          .order("is_default", { ascending: false });
        if (loadError) throw new Error(loadError.message);
        if (!cancelled) {
          const usable = (data ?? []).filter(
            (method) =>
              method.daraja_consumer_key &&
              method.daraja_consumer_secret &&
              method.daraja_passkey,
          );
          setMethods(usable);
          setMethodId(usable[0]?.id ?? "");
        }
      } catch (cause) {
        if (!cancelled) {
          setError(
            cause instanceof Error
              ? cause.message
              : "Could not load payment methods.",
          );
        }
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [operator]);

  const requestId = requestState?.id;
  const requestStatus = requestState?.status;

  useEffect(() => {
    if (!requestId || requestStatus !== "pending") return;
    const supabase = createClient();
    const interval = window.setInterval(async () => {
      const { data } = await supabase
        .from("payment_requests")
        .select("status, mpesa_receipt, result_desc")
        .eq("id", requestId)
        .maybeSingle();
      if (!data) return;
      setRequestState((previous) =>
        previous
          ? {
              ...previous,
              status: data.status,
              mpesaReceipt: data.mpesa_receipt,
              resultDesc: data.result_desc,
            }
          : previous,
      );
      if (data.status === "success") notifyPaymentsChanged();
    }, 4000);
    return () => window.clearInterval(interval);
  }, [requestId, requestStatus]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSending(true);
    setError(null);
    try {
      const response = await fetch("/api/safaricom/stk-push", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          childId: child.id,
          amountKes: Number(amount),
          methodId: methodId || undefined,
        }),
      });
      const payload = (await response.json().catch(() => null)) as
        | (StkInitResponse & { error?: string })
        | null;
      if (!response.ok || !payload) {
        throw new Error(
          payload?.error ?? `Request failed (${response.status}).`,
        );
      }
      setRequestState({
        id: payload.id,
        status: payload.status,
        amountKes: payload.amountKes,
        phone: payload.phone,
        customerMessage: payload.customerMessage,
        mpesaReceipt: null,
        resultDesc: null,
      });
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Could not send the M-Pesa prompt.",
      );
    } finally {
      setSending(false);
    }
  }

  const copy = requestState ? statusCopy[requestState.status] : null;

  return (
    <Modal
      open
      onClose={onClose}
      title="Request M-Pesa payment"
      description={`${child.fullName} · ${child.parent.fullName}`}
    >
      <div className="space-y-4">
        {error ? (
          <p className="rounded-md border border-overdue/20 bg-overdue/5 px-3 py-2 text-xs text-overdue">
            {error}
          </p>
        ) : null}

        {!requestState ? (
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="flex items-center justify-between rounded-md bg-background px-3 py-2.5 text-sm">
              <span className="text-muted">Outstanding balance</span>
              <span className="font-semibold tabular-nums text-foreground">
                {formatKes(child.balanceKes)}
              </span>
            </div>
            <Field
              label="Amount to request (KES)"
              htmlFor="request-amount"
              hint="A partial amount is allowed."
            >
              <Input
                id="request-amount"
                type="number"
                min={1}
                step={1}
                value={amount}
                onChange={(event) => setAmount(event.target.value)}
                required
              />
            </Field>
            {methods.length > 1 ? (
              <Field label="Collect via" htmlFor="request-method">
                <Select
                  id="request-method"
                  value={methodId}
                  onChange={(event) => setMethodId(event.target.value)}
                >
                  {methods.map((method) => (
                    <option key={method.id} value={method.id}>
                      {method.kind === "paybill"
                        ? `Paybill ${method.paybill_number ?? ""}`
                        : `Till ${method.till_number ?? ""}`}
                      {method.is_default ? " (default)" : ""}
                    </option>
                  ))}
                </Select>
              </Field>
            ) : methods.length === 1 ? (
              <p className="text-xs text-muted">
                Collecting via{" "}
                {methods[0].kind === "paybill"
                  ? `Paybill ${methods[0].paybill_number ?? ""}`
                  : `Till ${methods[0].till_number ?? ""}`}
                .
              </p>
            ) : (
              <p className="text-xs text-overdue">
                No payment method has Daraja credentials yet. Finish the
                Connect M-Pesa setup in Settings.
              </p>
            )}
            <p className="rounded-md border border-line bg-background/40 px-3 py-2 text-xs leading-5 text-muted">
              An M-Pesa prompt will be sent to {child.parent.phone}. The
              parent approves it with their M-Pesa PIN.
            </p>
            <div className="flex flex-col-reverse gap-2 border-t border-line pt-4 sm:flex-row sm:justify-end">
              <Button variant="secondary" onClick={onClose} disabled={sending}>
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={sending || methods.length === 0}
              >
                <Smartphone className="h-4 w-4" />
                {sending ? "Sending prompt..." : "Send M-Pesa prompt"}
              </Button>
            </div>
          </form>
        ) : (
          <div className="space-y-4">
            <div className="rounded-md border border-line p-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-sm font-medium text-foreground">
                  Prompt for {formatKes(requestState.amountKes)}
                </p>
                <span
                  className={`flex items-center gap-1.5 text-xs font-medium ${
                    copy?.className ?? ""
                  }`}
                >
                  {requestState.status === "pending" ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : requestState.status === "success" ? (
                    <CheckCircle2 className="h-3.5 w-3.5" />
                  ) : requestState.status === "failed" ? (
                    <XCircle className="h-3.5 w-3.5" />
                  ) : (
                    <Clock3 className="h-3.5 w-3.5" />
                  )}
                  {copy?.label}
                </span>
              </div>
              <p className="mt-1 text-xs text-muted">{requestState.phone}</p>
              {requestState.status === "pending" ? (
                <p className="mt-2 text-xs leading-5 text-muted">
                  {requestState.customerMessage ??
                    "Waiting for the parent to enter their M-Pesa PIN. This window updates automatically."}
                </p>
              ) : null}
              {requestState.status === "success" && requestState.mpesaReceipt ? (
                <p className="mt-2 text-xs text-paid">
                  Receipt {requestState.mpesaReceipt} · balance updated
                </p>
              ) : null}
              {requestState.resultDesc &&
              requestState.status !== "pending" ? (
                <p className="mt-2 text-xs text-muted">
                  {requestState.resultDesc}
                </p>
              ) : null}
            </div>
            <div className="flex justify-end gap-2 border-t border-line pt-4">
              {requestState.status !== "pending" ? (
                <Button
                  variant="secondary"
                  onClick={() => setRequestState(null)}
                >
                  Send another
                </Button>
              ) : null}
              <Button onClick={onClose}>Close</Button>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
