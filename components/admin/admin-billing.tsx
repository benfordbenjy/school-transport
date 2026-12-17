"use client";

import { useCallback, useEffect, useState } from "react";
import {
  CreditCard,
  MessageSquareText,
  ReceiptText,
  Users,
  type LucideIcon,
} from "lucide-react";
import type { AdminBillingSummary } from "@/types";
import { formatDateTime, formatKes } from "@/lib/format";
import { Badge } from "@/components/ui/badge";
import { SkeletonBlock, SkeletonTableRow } from "@/components/ui/skeleton";

function Stat({
  label,
  value,
  icon: Icon,
  tone,
}: {
  label: string;
  value: string;
  icon: LucideIcon;
  tone: string;
}) {
  return (
    <div className="rounded-lg border border-line bg-card p-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs text-muted">{label}</p>
        <span
          className={`flex h-7 w-7 items-center justify-center rounded-md ${tone}`}
        >
          <Icon className="h-3.5 w-3.5" aria-hidden="true" />
        </span>
      </div>
      <p className="mt-2 text-2xl font-semibold tabular-nums text-foreground">
        {value}
      </p>
    </div>
  );
}

export function AdminBillingView() {
  const [data, setData] = useState<AdminBillingSummary | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    const response = await fetch("/api/admin/billing");
    const payload = (await response.json().catch(() => null)) as
      | (AdminBillingSummary & { error?: string })
      | null;
    if (!response.ok || !payload) {
      throw new Error(payload?.error ?? "Could not load billing data.");
    }
    setData(payload);
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function run() {
      try {
        await load();
      } catch (cause) {
        if (!cancelled) {
          setError(
            cause instanceof Error
              ? cause.message
              : "Could not load billing data.",
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void run();

    const refresh = () => {
      void load().catch((cause) =>
        console.error("Billing refresh failed", cause),
      );
    };
    const interval = window.setInterval(refresh, 5000);
    window.addEventListener("focus", refresh);
    return () => {
      cancelled = true;
      window.clearInterval(interval);
      window.removeEventListener("focus", refresh);
    };
  }, [load]);

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-foreground md:text-2xl">
          Billing
        </h1>
        <p className="mt-1 text-sm text-muted">
          Every subscription payment received from operators, with running
          totals.
        </p>
      </div>

      {error ? (
        <p className="rounded-md border border-overdue/20 bg-overdue/5 px-3 py-2 text-sm text-overdue">
          {error}
        </p>
      ) : null}

      {loading ? (
        <div className="space-y-5" aria-busy="true" aria-label="Loading...">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {[0, 1, 2, 3].map((index) => (
              <div
                key={index}
                className="rounded-lg border border-line bg-card p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <SkeletonBlock className="h-3 w-24" />
                  <SkeletonBlock className="h-7 w-7" />
                </div>
                <SkeletonBlock className="mt-2 h-7 w-20" />
              </div>
            ))}
          </div>
          <div className="rounded-lg border border-line bg-card">
            <div className="border-b border-line px-4 py-3">
              <SkeletonBlock className="h-4 w-40" />
            </div>
            {[0, 1, 2, 3].map((index) => (
              <SkeletonTableRow key={index} columns={6} />
            ))}
          </div>
        </div>
      ) : data ? (
        <>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <Stat
              label="Total collected"
              value={formatKes(data.totalCollectedKes)}
              icon={CreditCard}
              tone="bg-paid/10 text-paid"
            />
            <Stat
              label="This month"
              value={formatKes(data.monthCollectedKes)}
              icon={ReceiptText}
              tone="bg-due/10 text-due"
            />
            <Stat
              label="Payments"
              value={String(data.successfulCount)}
              icon={Users}
              tone="bg-background text-foreground"
            />
            <Stat
              label="Pending prompts"
              value={String(data.pendingCount)}
              icon={MessageSquareText}
              tone="bg-sky-50 text-sky-700"
            />
          </div>

          <section className="content-fade-in rounded-lg border border-line bg-card">
            <div className="flex items-center justify-between border-b border-line px-4 py-3 md:px-5">
              <h2 className="text-sm font-semibold text-foreground">
                Subscriber payments
              </h2>
              <Badge tone="neutral">{data.payments.length}</Badge>
            </div>

            <div className="hidden overflow-x-auto md:block">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-line text-xs tracking-wide text-muted uppercase">
                  <tr>
                    <th scope="col" className="px-4 py-3 font-medium">
                      Date
                    </th>
                    <th scope="col" className="px-4 py-3 font-medium">
                      Operator
                    </th>
                    <th scope="col" className="px-4 py-3 font-medium">
                      Plan
                    </th>
                    <th scope="col" className="px-4 py-3 font-medium">
                      Cycle
                    </th>
                    <th scope="col" className="px-4 py-3 text-right font-medium">
                      Amount
                    </th>
                    <th scope="col" className="px-4 py-3 font-medium">
                      Receipt
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {data.payments.map((payment) => (
                    <tr key={payment.id} className="hover:bg-background/60">
                      <td className="px-4 py-3 text-muted">
                        {formatDateTime(payment.paidAt ?? payment.createdAt)}
                      </td>
                      <td className="px-4 py-3 text-foreground">
                        {payment.operatorName}
                      </td>
                      <td className="px-4 py-3 text-foreground">
                        {payment.planName}
                      </td>
                      <td className="px-4 py-3">
                        <Badge tone="neutral" className="capitalize">
                          {payment.billingCycle}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right font-medium tabular-nums text-foreground">
                        {formatKes(payment.amountKes)}
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-muted">
                        {payment.mpesaReceipt ?? "-"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="divide-y divide-line md:hidden">
              {data.payments.map((payment) => (
                <article key={payment.id} className="p-4 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-medium text-foreground">
                      {formatKes(payment.amountKes)}
                    </p>
                    <Badge tone="neutral" className="capitalize">
                      {payment.billingCycle}
                    </Badge>
                  </div>
                  <p className="mt-1 text-muted">
                    {payment.operatorName} · {payment.planName}
                  </p>
                  <p className="mt-0.5 text-muted">
                    {formatDateTime(payment.paidAt ?? payment.createdAt)} ·{" "}
                    <span className="font-mono">
                      {payment.mpesaReceipt ?? "no receipt"}
                    </span>
                  </p>
                </article>
              ))}
            </div>

            {data.payments.length === 0 ? (
              <p className="px-4 py-10 text-center text-xs text-muted">
                No subscriber payments yet. Successful M-Pesa plan payments
                appear here.
              </p>
            ) : null}
          </section>
        </>
      ) : null}
    </div>
  );
}
