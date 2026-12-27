"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import {
  ArrowUpRight,
  CircleDollarSign,
  Clock,
  MessageSquareText,
  Plus,
  Wallet,
} from "lucide-react";
import { FollowUpList } from "@/components/dashboard/follow-up-list";
import { KpiCard } from "@/components/dashboard/kpi-card";
import { MonthPicker } from "@/components/dashboard/month-picker";
import { SkeletonBlock, SkeletonKpiCard } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/layout/page-header";
import { useOperator } from "@/components/providers/operator-provider";
import { createClient } from "@/lib/supabase/client";
import { formatKes, formatPeriodLabel } from "@/lib/format";
import { useLiveVersion } from "@/lib/use-live-version";
import {
  buildFollowUps,
  currentPeriod,
  getDashboardData,
  type DashboardData,
} from "@/lib/queries";
import { cn } from "@/lib/utils";
import type { PeriodTotals } from "@/types";

const emptyTotals: PeriodTotals = {
  expectedKes: 0,
  collectedKes: 0,
  overdueKes: 0,
};

export default function HomePage() {
  const {
    operator,
    loading: operatorLoading,
    error: operatorError,
  } = useOperator();
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const version = useLiveVersion();
  const [selectedPeriod, setSelectedPeriod] = useState<string | null>(null);
  const activePeriod = selectedPeriod ?? currentPeriod();

  useEffect(() => {
    if (!operator) return;
    const operatorId = operator.id;
    let cancelled = false;

    async function load() {
      try {
        const supabase = createClient();
        const dashboard = await getDashboardData(
          supabase,
          operatorId,
          activePeriod,
        );
        if (!cancelled) {
          setData(dashboard);
          setError(null);
        }
      } catch (cause) {
        if (!cancelled) {
          setError(
            cause instanceof Error
              ? cause.message
              : "Could not load your dashboard.",
          );
        }
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [operator, version, activePeriod]);

  const firstName = operator?.owner_name?.split(" ")[0] || "Operator";
  const monthly = data?.monthly ?? emptyTotals;
  const termly = data?.termly ?? emptyTotals;
  const isCurrentMonth = activePeriod === currentPeriod();
  const monthlyExpected =
    isCurrentMonth && operator && operator.expected_monthly_kes > 0
      ? operator.expected_monthly_kes
      : monthly.expectedKes;
  const termlyExpected =
    isCurrentMonth && operator && operator.expected_termly_kes > 0
      ? operator.expected_termly_kes
      : termly.expectedKes;
  const childCount = data?.children.length ?? 0;
  const overdueCount =
    data?.children.filter((child) => child.paymentStatus === "overdue")
      .length ?? 0;
  const followUps = data ? buildFollowUps(data.children) : [];

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Habari, ${firstName}`}
        description="Here's where things stand across your routes today."
        actions={
          <MonthPicker value={activePeriod} onChange={setSelectedPeriod} />
        }
      />

      {error ? (
        <p className="rounded-md border border-overdue/20 bg-overdue/5 px-3 py-2 text-sm text-overdue">
          {error}
        </p>
      ) : null}

      {operatorError || (!operatorLoading && !operator) ? (
        <p className="rounded-lg border border-overdue/20 bg-overdue/5 px-4 py-4 text-sm text-overdue">
          {operatorError ??
            "Could not load your operator profile. Refresh the page or sign in again."}
        </p>
      ) : !data && !error ? (
        <div className="space-y-6" aria-busy="true" aria-label="Loading...">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2].map((index) => (
              <SkeletonKpiCard key={index} />
            ))}
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2].map((index) => (
              <SkeletonKpiCard key={`term-${index}`} />
            ))}
          </div>
        </div>
      ) : null}

      {data && childCount === 0 ? (
        <section className="rounded-lg border border-dashed border-line bg-card px-4 py-10 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-paid/10 text-paid">
            <Plus className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="mt-4 text-sm font-semibold text-foreground">
            No children yet
          </h2>
          <p className="mx-auto mt-1 max-w-sm text-xs leading-5 text-muted">
            Register your first child and their parent to start tracking fees,
            routes and SMS reminders.
          </p>
          <Link
            href="/children"
            className="mt-4 inline-flex h-12 items-center justify-center gap-2 rounded-md bg-paid px-4 text-sm font-medium text-white hover:bg-paid/90 md:h-10"
          >
            <Plus className="h-4 w-4" />
            Register a child
          </Link>
        </section>
      ) : null}

      {data && childCount > 0 ? (
        <>
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-foreground">
                {isCurrentMonth ? "This month" : "Selected month"}
              </h2>
              <span className="text-xs text-muted">
                {formatPeriodLabel(activePeriod)}
              </span>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <KpiCard
                label="Expected"
                amountKes={monthlyExpected}
                hint={
                  isCurrentMonth &&
                  operator &&
                  operator.expected_monthly_kes > 0
                    ? "Target set in Settings"
                    : isCurrentMonth
                      ? `${childCount} children`
                      : "Estimated from current fees"
                }
                icon={Wallet}
                tone="neutral"
              />
              <KpiCard
                label="Collected"
                amountKes={monthly.collectedKes}
                hint="M-Pesa, cash and bank"
                icon={CircleDollarSign}
                tone="paid"
              />
              <KpiCard
                label="Overdue"
                amountKes={monthly.overdueKes}
                hint={`${overdueCount} children need follow-up`}
                icon={Clock}
                tone="overdue"
              />
            </div>
          </section>

          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-foreground">
                This term
              </h2>
              <span className="text-xs text-muted">
                Ends {formatPeriodLabel(activePeriod)}
              </span>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <KpiCard
                label="Expected"
                amountKes={termlyExpected}
                hint={
                  isCurrentMonth &&
                  operator &&
                  operator.expected_termly_kes > 0
                    ? "Target set in Settings"
                    : isCurrentMonth
                      ? "Term fees for all children"
                      : "Estimated from current fees"
                }
                icon={Wallet}
                tone="neutral"
              />
              <KpiCard
                label="Collected"
                amountKes={termly.collectedKes}
                hint="Cleared and partial payments"
                icon={CircleDollarSign}
                tone="paid"
              />
              <KpiCard
                label="Overdue"
                amountKes={termly.overdueKes}
                hint="Outstanding balances"
                icon={Clock}
                tone="overdue"
              />
            </div>
          </section>
        </>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-3">
        <section className="rounded-lg border border-line bg-card lg:col-span-2">
          <div className="flex items-center justify-between border-b border-line px-4 py-4 md:px-5">
            <div>
              <h2 className="text-sm font-semibold text-foreground">
                Needs follow-up today
              </h2>
              <p className="mt-0.5 text-xs text-muted">
                Unpaid balances across your routes
              </p>
            </div>
            <Link
              href="/children"
              className="text-xs font-medium text-paid hover:underline"
            >
              View all
            </Link>
          </div>
          {followUps.length > 0 ? (
            <FollowUpList items={followUps} operatorId={operator?.id} />
          ) : data ? (
            <p className="px-4 py-8 text-center text-xs text-muted md:px-5">
              No unpaid balances right now. Every child is cleared.
            </p>
          ) : (
            <div
              className="divide-y divide-line"
              aria-busy="true"
              aria-label="Loading..."
            >
              {[0, 1, 2].map((index) => (
                <div
                  key={index}
                  className="flex items-center gap-3 px-4 py-4 md:px-5"
                >
                  <SkeletonBlock className="h-9 w-9 rounded-full" />
                  <div className="flex-1 space-y-1.5">
                    <SkeletonBlock className="h-4 w-32" />
                    <SkeletonBlock className="h-3 w-44" />
                  </div>
                  <SkeletonBlock className="h-8 w-20" />
                </div>
              ))}
            </div>
          )}
        </section>

        <div className="space-y-4">
          <section className="rounded-lg border border-line bg-card p-4">
            <h2 className="text-sm font-semibold text-foreground">
              Quick actions
            </h2>
            <div className="mt-3 space-y-2">
              <Link
                href="/children"
                className="flex min-h-12 items-center gap-3 rounded-md border border-line px-3 text-sm font-medium text-foreground hover:bg-background"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-md bg-paid/10 text-paid">
                  <Plus className="h-4 w-4" aria-hidden="true" />
                </span>
                Register a child
                <ArrowUpRight className="ml-auto h-4 w-4 text-muted" />
              </Link>
              <Link
                href="/children"
                className="flex min-h-12 items-center gap-3 rounded-md border border-line px-3 text-sm font-medium text-foreground hover:bg-background"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-md bg-due/10 text-due">
                  <CircleDollarSign className="h-4 w-4" aria-hidden="true" />
                </span>
                Record a payment
                <ArrowUpRight className="ml-auto h-4 w-4 text-muted" />
              </Link>
              <Link
                href="/sms-logs"
                className="flex min-h-12 items-center gap-3 rounded-md border border-line px-3 text-sm font-medium text-foreground hover:bg-background"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-md bg-sky-50 text-sky-700">
                  <MessageSquareText className="h-4 w-4" aria-hidden="true" />
                </span>
                View SMS logs
                <ArrowUpRight className="ml-auto h-4 w-4 text-muted" />
              </Link>
            </div>
          </section>

          <section className="rounded-lg border border-line bg-card p-4">
            <h2 className="text-sm font-semibold text-foreground">
              Automated SMS
            </h2>
            <p className="mt-2 text-xs text-muted">
              Sender ID {operator?.sender_id || "not set"} · reminders and
              receipts are logged automatically.
            </p>
            <Link
              href="/settings"
              className="mt-3 inline-flex text-xs font-medium text-paid hover:underline"
            >
              Manage SMS settings
            </Link>
          </section>

          <section className="rounded-lg border border-line bg-card p-4">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-foreground">
                Collection history
              </h2>
              <span className="text-xs text-muted">12 months</span>
            </div>
            {data ? (
              <ul className="mt-2 divide-y divide-line">
                {data.history.map((entry) => (
                  <li key={entry.period}>
                    <button
                      type="button"
                      onClick={() => setSelectedPeriod(entry.period)}
                      aria-pressed={entry.period === activePeriod}
                      className={cn(
                        "flex w-full items-center justify-between gap-2 py-2.5 text-left text-xs transition-colors",
                        entry.period === activePeriod
                          ? "font-medium text-paid"
                          : "text-muted hover:text-foreground",
                      )}
                    >
                      <span className="min-w-0 truncate">
                        {formatPeriodLabel(entry.period)}
                      </span>
                      <span className="flex shrink-0 items-center gap-2">
                        {entry.paymentCount > 0 ? (
                          <span className="text-[10px] text-muted">
                            {entry.paymentCount}{" "}
                            {entry.paymentCount === 1 ? "pmt" : "pmts"}
                          </span>
                        ) : null}
                        <span className="tabular-nums">
                          {formatKes(entry.collectedKes)}
                        </span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <div
                className="mt-2 space-y-2"
                aria-busy="true"
                aria-label="Loading..."
              >
                {[0, 1, 2, 3].map((index) => (
                  <div
                    key={index}
                    className="flex items-center justify-between gap-2 py-1.5"
                  >
                    <SkeletonBlock className="h-3 w-24" />
                    <SkeletonBlock className="h-3 w-16" />
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
