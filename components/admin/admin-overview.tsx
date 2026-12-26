"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  Baby,
  Clock,
  MessageSquareText,
  Search,
  ShieldCheck,
  Users,
  type LucideIcon,
} from "lucide-react";
import type {
  AdminOperatorAction,
  AdminOperatorSummary,
  AdminOverview,
} from "@/types";
import type { SubscriptionPlanRow } from "@/types/database";
import { formatDateTime, formatKes } from "@/lib/format";
import { useAutoDismiss } from "@/lib/use-auto-dismiss";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SkeletonBlock, SkeletonTableRow } from "@/components/ui/skeleton";
import { Input, Select } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";

interface PlanOption {
  id: string;
  name: string;
  priceKes: number;
  billingInterval: string;
  termDurationDays: number;
}

function Stat({
  label,
  value,
  icon: Icon,
  tone,
}: {
  label: string;
  value: number;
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
        {value.toLocaleString("en-KE")}
      </p>
    </div>
  );
}

function SmsUsageCell({ used, limit }: { used: number; limit: number }) {
  const percent = limit > 0 ? (used / limit) * 100 : 100;
  const tone =
    percent >= 100
      ? "text-overdue"
      : percent >= 80
        ? "text-due"
        : "text-muted";
  return (
    <span className={`text-xs tabular-nums ${tone}`}>
      {used} / {limit} SMS
    </span>
  );
}

function toDateTimeLocal(iso: string): string {
  const date = new Date(iso);
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(
    date.getDate(),
  )}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function StatusBadge({ status }: { status: AdminOperatorSummary["status"] }) {
  const tone =
    status === "active"
      ? "paid"
      : status === "suspended" || status === "past_due"
        ? "overdue"
        : "due";
  return <Badge tone={tone}>{status}</Badge>;
}

export function AdminOverviewView() {
  const [overview, setOverview] = useState<AdminOverview | null>(null);
  const [operators, setOperators] = useState<AdminOperatorSummary[]>([]);
  const [plans, setPlans] = useState<PlanOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [planFilter, setPlanFilter] = useState("all");
  const [planTarget, setPlanTarget] = useState<AdminOperatorSummary | null>(
    null,
  );
  const [planChoice, setPlanChoice] = useState("");
  const [trialTarget, setTrialTarget] =
    useState<AdminOperatorSummary | null>(null);
  const [trialDays, setTrialDays] = useState("14");
  const [trialDate, setTrialDate] = useState("");

  useAutoDismiss(notice, () => setNotice(null));

  const load = useCallback(async () => {
    const [overviewResponse, operatorsResponse, plansResponse] =
      await Promise.all([
        fetch("/api/admin/overview"),
        fetch("/api/admin/operators"),
        fetch("/api/admin/plans"),
      ]);
    if (
      !overviewResponse.ok ||
      !operatorsResponse.ok ||
      !plansResponse.ok
    ) {
      const failed = [overviewResponse, operatorsResponse, plansResponse].find(
        (response) => !response.ok,
      );
      const payload = (await failed?.json().catch(() => null)) as {
        error?: string;
      } | null;
      throw new Error(payload?.error ?? "Could not load admin data.");
    }
    const overviewData = (await overviewResponse.json()) as AdminOverview;
    const operatorsData = (await operatorsResponse.json()) as {
      operators: AdminOperatorSummary[];
    };
    const plansData = (await plansResponse.json()) as {
      plans: SubscriptionPlanRow[];
    };
    setOverview(overviewData);
    setOperators(operatorsData.operators);
    setPlans(
      plansData.plans.map((plan) => ({
        id: plan.id,
        name: plan.name,
        priceKes: plan.monthly_price_kes ?? 0,
        billingInterval: plan.billing_interval,
        termDurationDays: plan.term_duration_days ?? 100,
      })),
    );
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
              : "Could not load admin data.",
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void run();

    const refresh = () => {
      void load().catch((cause) =>
        console.error("Admin refresh failed", cause),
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

  async function runAction(
    operatorId: string,
    action: AdminOperatorAction,
    extra?: {
      planId?: string;
      days?: number;
      trialEndsAt?: string;
      expiresAt?: string;
    },
  ) {
    setBusyId(operatorId);
    setError(null);
    try {
      const response = await fetch("/api/admin/operators", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ operatorId, action, ...extra }),
      });
      const payload = (await response.json().catch(() => null)) as {
        error?: string;
        message?: string;
      } | null;
      if (!response.ok) {
        throw new Error(
          payload?.error ?? `Request failed (${response.status}).`,
        );
      }
      setNotice(payload?.message ?? "Updated.");
      await load();
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Could not update the operator.",
      );
    } finally {
      setBusyId(null);
    }
  }

  async function handleChangePlan() {
    if (!planTarget) return;
    await runAction(planTarget.id, "change_plan", { planId: planChoice });
    setPlanTarget(null);
  }

  async function handleExtendTrial() {
    if (!trialTarget) return;
    await runAction(trialTarget.id, "extend_trial", {
      days: Number(trialDays) || 14,
    });
    setTrialTarget(null);
  }

  async function handleSetTrialDate() {
    if (!trialTarget || !trialDate) return;
    await runAction(trialTarget.id, "set_expiry", {
      expiresAt: new Date(trialDate).toISOString(),
    });
    setTrialTarget(null);
  }

  async function handleActivateMonthly() {
    if (!trialTarget) return;
    await runAction(trialTarget.id, "activate_monthly");
    setTrialTarget(null);
  }

  async function handleActivateTermly() {
    if (!trialTarget) return;
    await runAction(trialTarget.id, "activate_termly");
    setTrialTarget(null);
  }

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return operators.filter((operator) => {
      const matchesSearch =
        term.length === 0 ||
        [
          operator.businessName,
          operator.ownerName,
          operator.phone ?? "",
          operator.email,
        ]
          .join(" ")
          .toLowerCase()
          .includes(term);
      const matchesStatus =
        statusFilter === "all" || operator.status === statusFilter;
      const matchesPlan =
        planFilter === "all" || operator.planId === planFilter;
      return matchesSearch && matchesStatus && matchesPlan;
    });
  }, [operators, search, statusFilter, planFilter]);

  function rowActions(operator: AdminOperatorSummary) {
    const busy = busyId === operator.id;
    return (
      <div className="flex flex-wrap items-center gap-1.5 md:justify-end">
        <Button
          size="sm"
          variant="secondary"
          onClick={() => {
            setPlanTarget(operator);
            setPlanChoice(operator.planId ?? plans[0]?.id ?? "");
          }}
          disabled={busy}
        >
          Change plan
        </Button>
        <Button
          size="sm"
          variant="secondary"
          onClick={() => {
            setTrialTarget(operator);
            setTrialDays("14");
            setTrialDate(
              operator.subscriptionExpiresAt
                ? toDateTimeLocal(operator.subscriptionExpiresAt)
                : "",
            );
          }}
          disabled={busy}
        >
          Subscription
        </Button>
        <Button
          size="sm"
          variant={operator.status === "suspended" ? "primary" : "danger"}
          onClick={() =>
            void runAction(
              operator.id,
              operator.status === "suspended" ? "activate" : "suspend",
            )
          }
          disabled={busy}
        >
          {operator.status === "suspended" ? "Activate" : "Suspend"}
        </Button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-foreground md:text-2xl">
          Platform overview
        </h1>
        <p className="mt-1 text-sm text-muted">
          Every transport operator, plan and account status in one place.
        </p>
      </div>

      {error ? (
        <p className="rounded-md border border-overdue/20 bg-overdue/5 px-3 py-2 text-sm text-overdue">
          {error}
        </p>
      ) : null}
      {notice ? (
        <p className="rounded-md border border-paid/20 bg-paid/5 px-3 py-2 text-sm text-paid">
          {notice}
        </p>
      ) : null}

      {loading ? (
        <div className="space-y-6" aria-busy="true" aria-label="Loading...">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2, 3, 4, 5].map((index) => (
              <div
                key={index}
                className="rounded-lg border border-line bg-card p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <SkeletonBlock className="h-3 w-24" />
                  <SkeletonBlock className="h-7 w-7" />
                </div>
                <SkeletonBlock className="mt-2 h-7 w-16" />
              </div>
            ))}
          </div>
          <div className="rounded-lg border border-line bg-card">
            <div className="border-b border-line px-4 py-4">
              <SkeletonBlock className="h-4 w-40" />
            </div>
            {[0, 1, 2, 3].map((index) => (
              <SkeletonTableRow key={index} columns={7} />
            ))}
          </div>
        </div>
      ) : overview ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <Stat
            label="Total operators"
            value={overview.totalOperators}
            icon={Users}
            tone="bg-background text-foreground"
          />
          <Stat
            label="Active accounts"
            value={overview.activeAccounts}
            icon={ShieldCheck}
            tone="bg-paid/10 text-paid"
          />
          <Stat
            label="Trial accounts"
            value={overview.trialAccounts}
            icon={Clock}
            tone="bg-due/10 text-due"
          />
          <Stat
            label="Expired trials"
            value={overview.expiredAccounts}
            icon={AlertTriangle}
            tone="bg-overdue/10 text-overdue"
          />
          <Stat
            label="Registered children"
            value={overview.totalChildren}
            icon={Baby}
            tone="bg-sky-50 text-sky-700"
          />
          <Stat
            label="HashBack SMS sent"
            value={overview.totalSms}
            icon={MessageSquareText}
            tone="bg-paid/10 text-paid"
          />
          {overview.smsProviderConnected ? (
            <div className="rounded-lg border border-paid/20 bg-paid/5 p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs text-muted">SMS provider health</p>
                <span className="flex h-7 w-7 items-center justify-center rounded-md bg-paid/10 text-paid">
                  <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
              </div>
              <p className="mt-2 text-sm font-semibold text-foreground">
                Connected (Live)
              </p>
              <p className="mt-1 text-xs text-muted">
                HashSMS {formatKes(
                  overview.hashbackCredit.balanceKes ?? 0,
                )} master balance · {overview.hashbackCredit.units ?? 0} SMS units
              </p>
              {overview.hashbackCredit.message ? (
                <p className="mt-1 text-xs text-muted">
                  {overview.hashbackCredit.message}
                </p>
              ) : null}
            </div>
          ) : (
            <div className="rounded-lg border border-overdue/20 bg-overdue/5 p-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs text-muted">SMS provider health</p>
                <span className="flex h-7 w-7 items-center justify-center rounded-md bg-overdue/10 text-overdue">
                  <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                </span>
              </div>
              <p className="mt-2 text-sm font-semibold text-foreground">
                Not connected
              </p>
              <p className="mt-1 text-xs text-muted text-overdue">
                No active SMS provider or API key — receipts will not be sent.
              </p>
              <p className="mt-1 text-xs text-muted">
                Set SMS_PROVIDER_ENABLED=true, HASHBACK_SMS_MODE=live and
                HASHBACK_API_KEY.
              </p>
            </div>
          )}
        </div>
      ) : null}

      {overview ? (
        <div className="rounded-lg border border-line bg-card p-4">
          <div className="flex items-center justify-between gap-2">
            <p className="text-xs text-muted">Master HashBack credit</p>
            <MessageSquareText
              className="h-3.5 w-3.5 text-muted"
              aria-hidden="true"
            />
          </div>
          {overview.hashbackCredit.available ? (
            <>
              <p className="mt-2 text-2xl font-semibold tabular-nums text-foreground">
                {formatKes(overview.hashbackCredit.balanceKes ?? 0)}
              </p>
              {overview.hashbackCredit.units !== undefined ? (
                <p className="mt-1 text-xs text-muted">
                  {overview.hashbackCredit.units.toLocaleString("en-KE")} SMS
                  units available
                </p>
              ) : null}
            </>
          ) : (
            <p className="mt-2 text-xs leading-5 text-muted">
              {overview.hashbackCredit.message ?? "Balance unavailable."}
            </p>
          )}
        </div>
      ) : null}

      <section className="content-fade-in rounded-lg border border-line bg-card">
        <div className="flex flex-col gap-3 border-b border-line px-4 py-4 md:flex-row md:items-center md:justify-between md:px-5">
          <div>
            <h2 className="text-sm font-semibold text-foreground">
              Operators directory
            </h2>
            <p className="mt-0.5 text-xs text-muted">
              {filtered.length} of {operators.length} operators
            </p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted"
                aria-hidden="true"
              />
              <Input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search shuttle, owner, phone or email"
                className="pl-9 sm:w-64"
                aria-label="Search operators"
              />
            </div>
            <Select
              value={statusFilter}
              onChange={(event) => setStatusFilter(event.target.value)}
              aria-label="Filter by status"
              className="sm:w-36"
            >
              <option value="all">All statuses</option>
              <option value="active">Active</option>
              <option value="trial">Trial</option>
              <option value="past_due">Past due</option>
              <option value="suspended">Suspended</option>
            </Select>
            <Select
              value={planFilter}
              onChange={(event) => setPlanFilter(event.target.value)}
              aria-label="Filter by plan"
              className="sm:w-40"
            >
              <option value="all">All plans</option>
              {plans.map((plan) => (
                <option key={plan.id} value={plan.id}>
                  {plan.name}
                </option>
              ))}
            </Select>
          </div>
        </div>

        <div className="hidden overflow-x-auto md:block">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-line text-xs tracking-wide text-muted uppercase">
              <tr>
                <th scope="col" className="px-4 py-3 font-medium">
                  Shuttle
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  Owner
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  Plan
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  Status
                </th>
                <th scope="col" className="px-4 py-3 text-right font-medium">
                  Children
                </th>
                <th scope="col" className="px-4 py-3 text-right font-medium">
                  SMS this month
                </th>
                <th scope="col" className="px-4 py-3 text-right font-medium">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {filtered.map((operator) => (
                <tr key={operator.id} className="hover:bg-background/60">
                  <td className="px-4 py-3">
                    <p className="font-medium text-foreground">
                      {operator.businessName}
                    </p>
                    <p className="text-xs text-muted">{operator.email}</p>
                  </td>
                  <td className="px-4 py-3">
                    <p className="text-foreground">
                      {operator.ownerName || "No owner"}
                    </p>
                    <p className="text-xs text-muted">
                      {operator.phone ?? "No phone"}
                    </p>
                  </td>
                  <td className="px-4 py-3">
                    <p className="text-foreground">
                      {operator.planName ?? "No plan"}
                    </p>
                    <p className="text-xs text-muted capitalize">
                      {operator.billingCycle} ·{" "}
                      {operator.subscriptionExpiresAt
                        ? `expires ${formatDateTime(operator.subscriptionExpiresAt)} · ${operator.daysRemaining}d left`
                        : "no expiry - set it in Subscription"}
                    </p>
                    {operator.upgradePlanName ? (
                      <Badge tone="due" className="mt-1">
                        Upgrade request: {operator.upgradePlanName}
                      </Badge>
                    ) : null}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={operator.status} />
                  </td>
                  <td className="px-4 py-3 text-right tabular-nums text-foreground">
                    {operator.childrenCount}
                  </td>
                  <td className="px-4 py-3 text-right">
                    <SmsUsageCell
                      used={operator.smsUsed}
                      limit={operator.smsLimit}
                    />
                  </td>
                  <td className="px-4 py-3">{rowActions(operator)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="divide-y divide-line md:hidden">
          {filtered.map((operator) => (
            <article key={operator.id} className="p-4">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-foreground">
                    {operator.businessName}
                  </p>
                  <p className="text-xs text-muted">
                    {operator.ownerName || "No owner"} ·{" "}
                    {operator.phone ?? "No phone"}
                  </p>
                </div>
                <StatusBadge status={operator.status} />
              </div>
              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
                <span>Plan: {operator.planName ?? "None"}</span>
                <span>Children: {operator.childrenCount}</span>
                <SmsUsageCell
                  used={operator.smsUsed}
                  limit={operator.smsLimit}
                />
                <span className="capitalize">{operator.billingCycle}</span>
                <span>
                  {operator.subscriptionExpiresAt
                    ? `Expires ${formatDateTime(operator.subscriptionExpiresAt)} (${operator.daysRemaining}d)`
                    : "No expiry"}
                </span>
              </div>
              {operator.upgradePlanName ? (
                <Badge tone="due" className="mt-2">
                  Upgrade request: {operator.upgradePlanName}
                </Badge>
              ) : null}
              <div className="mt-3">{rowActions(operator)}</div>
            </article>
          ))}
        </div>

        {!loading && filtered.length === 0 ? (
          <p className="px-4 py-10 text-center text-xs text-muted">
            No operators match these filters.
          </p>
        ) : null}
      </section>

      {planTarget ? (
        <Modal
          open
          onClose={() => setPlanTarget(null)}
          title="Change plan"
          description={planTarget.businessName}
        >
          <div className="space-y-4">
            <div className="space-y-1.5">
              <label
                htmlFor="admin-plan-choice"
                className="block text-xs font-medium text-foreground"
              >
                Plan tier
              </label>
              <Select
                id="admin-plan-choice"
                value={planChoice}
                onChange={(event) => setPlanChoice(event.target.value)}
              >
                {plans.map((plan) => (
                  <option key={plan.id} value={plan.id}>
                    {plan.name} · KES{" "}
                    {plan.priceKes.toLocaleString("en-KE")}/
                    {plan.billingInterval}
                  </option>
                ))}
              </Select>
            </div>
            <div className="flex flex-col-reverse gap-2 border-t border-line pt-4 sm:flex-row sm:justify-end">
              <Button variant="secondary" onClick={() => setPlanTarget(null)}>
                Cancel
              </Button>
              <Button
                onClick={() => void handleChangePlan()}
                disabled={!planChoice || busyId === planTarget.id}
              >
                {busyId === planTarget.id ? "Saving..." : "Save plan"}
              </Button>
            </div>
          </div>
        </Modal>
      ) : null}

      {trialTarget ? (
        <Modal
          open
          onClose={() => setTrialTarget(null)}
          title="Manage subscription"
          description={trialTarget.businessName}
        >
          <div className="space-y-4">
            <p className="text-xs text-muted">
              Current expiry:{" "}
              <span className="font-medium text-foreground">
                {trialTarget.subscriptionExpiresAt
                  ? formatDateTime(trialTarget.subscriptionExpiresAt)
                  : "Not set"}
              </span>{" "}
              · <span className="capitalize">{trialTarget.billingCycle}</span>{" "}
              · {trialTarget.daysRemaining}d left
            </p>

            <div className="grid gap-2 sm:grid-cols-2">
              <Button
                variant="secondary"
                onClick={() => void handleActivateMonthly()}
                disabled={busyId === trialTarget.id}
              >
                Activate Monthly (+30 Days)
              </Button>
              <Button
                variant="secondary"
                onClick={() => void handleActivateTermly()}
                disabled={busyId === trialTarget.id}
              >
                Activate Termly (+
                {plans.find((plan) => plan.id === trialTarget.planId)
                  ?.termDurationDays ?? 100}{" "}
                Days)
              </Button>
            </div>

            <div className="rounded-md border border-line p-3">
              <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
                <div className="space-y-1.5">
                  <label
                    htmlFor="trial-days"
                    className="block text-xs font-medium text-foreground"
                  >
                    Extend by (days)
                  </label>
                  <Input
                    id="trial-days"
                    type="number"
                    min={1}
                    max={365}
                    step={1}
                    value={trialDays}
                    onChange={(event) => setTrialDays(event.target.value)}
                  />
                </div>
                <Button
                  variant="secondary"
                  onClick={() => void handleExtendTrial()}
                  disabled={busyId === trialTarget.id}
                >
                  Extend
                </Button>
              </div>
            </div>

            <div className="rounded-md border border-line p-3">
              <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-end">
                <div className="space-y-1.5">
                  <label
                    htmlFor="trial-date"
                    className="block text-xs font-medium text-foreground"
                  >
                    Set exact expiry
                  </label>
                  <Input
                    id="trial-date"
                    type="datetime-local"
                    value={trialDate}
                    onChange={(event) => setTrialDate(event.target.value)}
                  />
                  <p className="text-[11px] text-muted">
                    Sets the exact expiry date, earlier or later than the
                    current one.
                  </p>
                </div>
                <Button
                  variant="secondary"
                  onClick={() => void handleSetTrialDate()}
                  disabled={!trialDate || busyId === trialTarget.id}
                >
                  Save date
                </Button>
              </div>
            </div>

            <div className="flex justify-end border-t border-line pt-4">
              <Button onClick={() => setTrialTarget(null)}>Close</Button>
            </div>
          </div>
        </Modal>
      ) : null}
    </div>
  );
}
