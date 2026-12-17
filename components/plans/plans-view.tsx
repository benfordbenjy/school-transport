"use client";

import { useEffect, useState } from "react";
import {
  Bus,
  Check,
  Lock,
  MessageSquareText,
  Users,
  type LucideIcon,
} from "lucide-react";
import type {
  PaidBillingCycle,
  PlanPaymentRequestStatus,
  SubscriptionPlanRow,
} from "@/types/database";
import { formatDateTime, formatKes } from "@/lib/format";
import { getOperatorSubscriptionState } from "@/lib/subscription";
import { createClient } from "@/lib/supabase/client";
import { startOfUtcMonth } from "@/lib/sms-usage";
import { useOperator } from "@/components/providers/operator-provider";
import { resolvePlanAccess } from "@/lib/plan";
import { useAutoDismiss } from "@/lib/use-auto-dismiss";
import { useLiveVersion } from "@/lib/use-live-version";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";
import { PageHeader } from "@/components/layout/page-header";
import {
  SkeletonBlock,
  SkeletonProgressBar,
} from "@/components/ui/skeleton";

interface UsageCounts {
  children: number;
  routes: number;
  smsUsed: number;
}

interface CheckoutState {
  requestId: string;
  planName: string;
  amountKes: number;
  phone: string;
  customerMessage: string;
  status: PlanPaymentRequestStatus;
  receipt: string | null;
  resultDesc: string | null;
}

const checkoutStatusCopy: Record<
  PlanPaymentRequestStatus,
  { label: string; className: string }
> = {
  pending: { label: "Waiting for PIN", className: "text-due" },
  success: { label: "Paid", className: "text-paid" },
  failed: { label: "Failed", className: "text-overdue" },
  cancelled: { label: "Cancelled", className: "text-due" },
  timeout: { label: "Timed out", className: "text-due" },
};

function LimitMeter({
  label,
  used,
  limit,
  icon: Icon,
}: {
  label: string;
  used: number;
  limit: number;
  icon: LucideIcon;
}) {
  const percent =
    limit > 0 ? Math.min(100, Math.round((used / limit) * 100)) : 100;
  const tone =
    percent >= 100 ? "bg-overdue" : percent >= 80 ? "bg-due" : "bg-paid";
  return (
    <div className="rounded-md border border-line p-3">
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="flex items-center gap-1.5 text-muted">
          <Icon className="h-3.5 w-3.5" aria-hidden="true" />
          {label}
        </span>
        <span className="font-medium tabular-nums text-foreground">
          {used} / {limit}
        </span>
      </div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-background">
        <div
          className={`h-full rounded-full transition-all ${tone}`}
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  );
}

function cyclePrice(
  plan: SubscriptionPlanRow,
  cycle: PaidBillingCycle,
): number {
  return cycle === "monthly"
    ? (plan.monthly_price_kes ?? 0)
    : (plan.termly_price_kes ?? 0);
}

function cycleLabel(
  plan: SubscriptionPlanRow,
  cycle: PaidBillingCycle,
): string {
  return cycle === "monthly"
    ? "/ month"
    : `/${plan.term_duration_days ?? 100}-day term`;
}

function termSavings(plan: SubscriptionPlanRow): number {
  if (plan.monthly_price_kes <= 0 || plan.termly_price_kes <= 0) return 0;
  const monthsInTerm = plan.term_duration_days / 30;
  return Math.max(
    0,
    Math.round(plan.monthly_price_kes * monthsInTerm - plan.termly_price_kes),
  );
}

function trialDaysLeft(trialEndsAt: string | null): number | null {
  if (!trialEndsAt) return null;
  return Math.max(
    0,
    Math.ceil((new Date(trialEndsAt).getTime() - Date.now()) / 86_400_000),
  );
}

export function PlansView() {
  const {
    operator,
    plan,
    loading: operatorLoading,
    error: operatorError,
    refresh,
  } = useOperator();
  const access = resolvePlanAccess(operator, plan);
  const subscription = getOperatorSubscriptionState(operator);
  const liveVersion = useLiveVersion();
  const [billingCycle, setBillingCycle] =
    useState<PaidBillingCycle>("monthly");
  const [plans, setPlans] = useState<SubscriptionPlanRow[]>([]);
  const [counts, setCounts] = useState<UsageCounts | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [selectedPlan, setSelectedPlan] =
    useState<SubscriptionPlanRow | null>(null);
  const [requesting, setRequesting] = useState(false);
  const [payPhone, setPayPhone] = useState("");
  const [paying, setPaying] = useState(false);
  const [checkout, setCheckout] = useState<CheckoutState | null>(null);

  useAutoDismiss(notice, () => setNotice(null));

  useEffect(() => {
    if (!operator) return;
    const operatorId = operator.id;
    let cancelled = false;

    async function load() {
      try {
        const supabase = createClient();
        const [plansResult, childrenResult, routesResult, smsResult] =
          await Promise.all([
            supabase
              .from("subscription_plans")
              .select("*")
              .eq("is_active", true)
              .order("price_kes", { ascending: true }),
            supabase
              .from("children")
              .select("id", { count: "exact", head: true })
              .eq("operator_id", operatorId),
            supabase
              .from("routes")
              .select("id", { count: "exact", head: true })
              .eq("operator_id", operatorId),
            supabase
              .from("sms_logs")
              .select("id", { count: "exact", head: true })
              .eq("operator_id", operatorId)
              .gte("created_at", startOfUtcMonth())
              .in("status", ["sent", "delivered"]),
          ]);
        if (plansResult.error) throw new Error(plansResult.error.message);
        if (!cancelled) {
          setPlans(plansResult.data ?? []);
          setCounts({
            children: childrenResult.count ?? 0,
            routes: routesResult.count ?? 0,
            smsUsed: smsResult.count ?? 0,
          });
        }
      } catch (cause) {
        if (!cancelled) {
          setError(
            cause instanceof Error ? cause.message : "Could not load plans.",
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

  const checkoutId = checkout?.requestId;
  const checkoutStatus = checkout?.status;

  useEffect(() => {
    if (!checkoutId || checkoutStatus !== "pending") return;
    const supabase = createClient();
    const interval = window.setInterval(async () => {
      const { data } = await supabase
        .from("plan_payment_requests")
        .select("status, mpesa_receipt, result_desc")
        .eq("id", checkoutId)
        .maybeSingle();
      if (!data) return;
      setCheckout((previous) =>
        previous
          ? {
              ...previous,
              status: data.status,
              receipt: data.mpesa_receipt,
              resultDesc: data.result_desc,
            }
          : previous,
      );
      if (data.status === "success") refresh();
    }, 4000);
    return () => window.clearInterval(interval);
  }, [checkoutId, checkoutStatus, refresh]);

  function openPlan(tier: SubscriptionPlanRow) {
    setSelectedPlan(tier);
    setCheckout(null);
    setPayPhone(operator?.phone ?? "");
  }

  async function handlePay() {
    if (!selectedPlan || !operator) return;
    setPaying(true);
    setError(null);
    try {
      const response = await fetch("/api/plans/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          planId: selectedPlan.id,
          phone: payPhone,
          billingCycle,
        }),
      });
      const payload = (await response.json().catch(() => null)) as {
        requestId?: string;
        planName?: string;
        amountKes?: number;
        phone?: string;
        customerMessage?: string;
        error?: string;
      } | null;
      if (!response.ok || !payload?.requestId) {
        throw new Error(
          payload?.error ?? `Request failed (${response.status}).`,
        );
      }
      setCheckout({
        requestId: payload.requestId,
        planName: payload.planName ?? selectedPlan.name,
        amountKes: payload.amountKes ?? selectedPlan.price_kes,
        phone: payload.phone ?? payPhone,
        customerMessage:
          payload.customerMessage ?? "Check your phone for the prompt.",
        status: "pending",
        receipt: null,
        resultDesc: null,
      });
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Could not send the M-Pesa prompt.",
      );
    } finally {
      setPaying(false);
    }
  }

  async function handleRequestUpgrade() {
    if (!operator || !selectedPlan) return;
    setRequesting(true);
    setError(null);
    try {
      const { error: updateError } = await createClient()
        .from("operators")
        .update({
          upgrade_request_plan_id: selectedPlan.id,
          upgrade_requested_at: new Date().toISOString(),
        })
        .eq("id", operator.id);
      if (updateError) throw new Error(updateError.message);
      setNotice(
        `Upgrade request for ${selectedPlan.name} sent to the platform admin.`,
      );
      setSelectedPlan(null);
      refresh();
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Could not send the upgrade request.",
      );
    } finally {
      setRequesting(false);
    }
  }

  const trialDays = operator
    ? trialDaysLeft(operator.trial_ends_at)
    : null;
  const trialEnded =
    access.status === "past_due" && operator?.subscription_status === "trial";
  const statusLabel =
    access.status === "active"
      ? "Active"
      : access.status === "trial"
        ? `Trial${trialDays !== null ? ` · ${trialDays} days left` : ""}`
        : access.status === "past_due"
          ? trialEnded
            ? "Trial ended"
            : "Past due"
          : "Suspended";
  const statusTone =
    access.status === "active"
      ? "paid"
      : access.status === "trial"
        ? "due"
        : "overdue";
  const isLoading = operatorLoading || (operator ? loading : false);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Plans & Billing"
        description="Your subscription, usage limits and available tiers."
        actions={
          <div className="inline-flex rounded-full border border-line bg-card p-1">
            {(["monthly", "termly"] as const).map((cycle) => (
              <button
                key={cycle}
                type="button"
                onClick={() => setBillingCycle(cycle)}
                aria-pressed={billingCycle === cycle}
                className={`h-10 rounded-full px-4 text-xs font-medium capitalize transition-colors ${
                  billingCycle === cycle
                    ? "bg-paid text-white"
                    : "text-muted hover:text-foreground"
                }`}
              >
                {cycle}
              </button>
            ))}
          </div>
        }
      />

      {operatorError || (!operatorLoading && !operator) ? (
        <p className="rounded-md border border-overdue/20 bg-overdue/5 px-3 py-2 text-sm text-overdue">
          {operatorError ??
            "Could not load your operator profile. Refresh the page or sign in again."}
        </p>
      ) : null}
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

      {isLoading ? (
        <div className="space-y-5" aria-busy="true" aria-label="Loading...">
          <div className="rounded-lg border border-line bg-card p-4 md:p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-2">
                <SkeletonBlock className="h-3 w-40" />
                <SkeletonBlock className="h-6 w-32" />
                <SkeletonBlock className="h-4 w-24" />
              </div>
              <SkeletonBlock className="h-6 w-24 rounded-full" />
            </div>
            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              {[0, 1, 2].map((index) => (
                <SkeletonProgressBar key={index} />
              ))}
            </div>
          </div>
          <div className="content-fade-in grid gap-4 md:grid-cols-3">
            {[0, 1, 2].map((index) => (
              <div
                key={index}
                className="rounded-lg border border-line bg-card p-4"
              >
                <SkeletonBlock className="h-4 w-24" />
                <SkeletonBlock className="mt-3 h-7 w-28" />
                <SkeletonBlock className="mt-3 h-3 w-32" />
                <SkeletonBlock className="mt-1.5 h-3 w-28" />
                <SkeletonBlock className="mt-1.5 h-3 w-36" />
                <SkeletonBlock className="mt-4 h-10 w-full" />
              </div>
            ))}
          </div>
        </div>
      ) : operator ? (
        <>
          <section className="rounded-lg border border-line bg-card p-4 md:p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="text-xs tracking-wide text-muted uppercase">
                  Your current subscription
                </p>
                <h2 className="mt-1 text-xl font-semibold text-foreground">
                  {plan?.name ?? "Free Trial"}
                </h2>
                <p className="mt-1 text-sm tabular-nums text-muted">
                  {subscription.billingCycle === "trial"
                    ? "Free trial"
                    : formatKes(
                        plan
                          ? cyclePrice(
                              plan,
                              subscription.billingCycle === "termly"
                                ? "termly"
                                : "monthly",
                            )
                          : 0,
                      )}
                </p>
                <p className="mt-1 text-xs text-muted">
                  {subscription.billingCycle === "trial"
                    ? "Trial"
                    : subscription.billingCycle === "monthly"
                      ? "Monthly (30 days)"
                      : `Termly (${plan?.term_duration_days ?? 100} days)`}
                  {subscription.expiresAt
                    ? ` · expires ${formatDateTime(subscription.expiresAt)} · ${subscription.daysRemaining} days left`
                    : " · no expiry set - contact the platform admin"}
                </p>
              </div>
              <Badge tone={statusTone}>{statusLabel}</Badge>
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-3">
              <LimitMeter
                label="Registered children"
                used={counts?.children ?? 0}
                limit={access.maxChildren}
                icon={Users}
              />
              <LimitMeter
                label="Vehicles / routes"
                used={counts?.routes ?? 0}
                limit={access.maxRoutes}
                icon={Bus}
              />
              <LimitMeter
                label="Monthly SMS"
                used={counts?.smsUsed ?? 0}
                limit={plan?.monthly_sms_limit ?? 30}
                icon={MessageSquareText}
              />
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-2 rounded-md border border-line bg-background/40 px-3 py-2 text-xs">
              <MessageSquareText
                className="h-3.5 w-3.5 text-muted"
                aria-hidden="true"
              />
              <span className="text-muted">
                Automated HashBack SMS reminders:
              </span>
              <Badge tone={access.automatedSmsEnabled ? "paid" : "neutral"}>
                {access.automatedSmsEnabled ? "Included" : "Locked"}
              </Badge>
            </div>
          </section>

          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-foreground">
                Available plans
              </h2>
              <span className="text-xs text-muted tabular-nums">
                {plans.length} tiers
              </span>
            </div>

            {plans.length === 0 ? (
              <p className="rounded-lg border border-dashed border-line bg-card px-4 py-8 text-center text-xs text-muted">
                No plans are available right now. Contact the platform admin.
              </p>
            ) : (
              <div className="grid gap-4 md:grid-cols-3">
                {plans.map((tier) => {
                  const isCurrent = tier.id === operator.plan_id;
                  const requested =
                    operator.upgrade_request_plan_id === tier.id;
                  return (
                    <article
                      key={tier.id}
                      className={`flex flex-col rounded-lg border bg-card p-4 ${
                        isCurrent
                          ? "border-paid ring-1 ring-paid/20"
                          : "border-line"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-sm font-semibold text-foreground">
                          {tier.name}
                        </h3>
                        {isCurrent ? (
                          <Badge tone="paid">Current Plan</Badge>
                        ) : requested ? (
                          <Badge tone="due">Requested</Badge>
                        ) : null}
                      </div>
                      <p className="mt-2 text-xl font-semibold tabular-nums text-foreground">
                        {billingCycle === "termly" &&
                        tier.termly_price_kes <= 0
                          ? "Termly not available"
                          : formatKes(cyclePrice(tier, billingCycle))}
                        {billingCycle === "termly" &&
                        tier.termly_price_kes <= 0 ? null : (
                          <span className="text-xs font-normal text-muted">
                            {" "}
                            {cycleLabel(tier, billingCycle)}
                          </span>
                        )}
                      </p>
                      {billingCycle === "termly" && termSavings(tier) > 0 ? (
                        <p className="mt-1 text-xs font-medium text-paid">
                          Save {formatKes(termSavings(tier))} vs monthly
                        </p>
                      ) : null}
                      <ul className="mt-3 flex-1 space-y-1.5 text-xs text-muted">
                        <li className="flex items-center gap-1.5">
                          <Users className="h-3.5 w-3.5" aria-hidden="true" />
                          {tier.max_children} children
                        </li>
                        <li className="flex items-center gap-1.5">
                          <Bus className="h-3.5 w-3.5" aria-hidden="true" />
                          {tier.max_routes} routes / vehicles
                        </li>
                        <li className="flex items-center gap-1.5">
                          <MessageSquareText
                            className="h-3.5 w-3.5"
                            aria-hidden="true"
                          />
                          {tier.monthly_sms_limit} SMS / month
                        </li>
                        <li className="flex items-center gap-1.5">
                          {tier.automated_sms_enabled ? (
                            <Check
                              className="h-3.5 w-3.5 text-paid"
                              aria-hidden="true"
                            />
                          ) : (
                            <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                          )}
                          Automated SMS{" "}
                          {tier.automated_sms_enabled ? "included" : "locked"}
                        </li>
                      </ul>
                      {isCurrent ? (
                        <Button
                          className="mt-4 w-full"
                          variant="secondary"
                          disabled
                        >
                          Current plan
                        </Button>
                      ) : (
                        <Button
                          className="mt-4 w-full"
                          variant={requested ? "secondary" : "primary"}
                          onClick={() => openPlan(tier)}
                          disabled={
                            requested ||
                            (billingCycle === "termly" &&
                              tier.termly_price_kes <= 0)
                          }
                        >
                          {requested
                            ? "Upgrade requested"
                            : `Upgrade / Switch to ${tier.name}`}
                        </Button>
                      )}
                    </article>
                  );
                })}
              </div>
            )}
          </section>
        </>
      ) : null}

      {selectedPlan ? (
        <Modal
          open
          onClose={() => setSelectedPlan(null)}
          title={`Switch to ${selectedPlan.name}`}
          description="Plan upgrade request"
        >
          <div className="space-y-4">
            <div className="rounded-md border border-line bg-background/40 p-3">
              <p className="text-2xl font-semibold tabular-nums text-foreground">
                {formatKes(cyclePrice(selectedPlan, billingCycle))}
                <span className="text-xs font-normal text-muted">
                  {" "}
                  {cycleLabel(selectedPlan, billingCycle)}
                </span>
              </p>
              <ul className="mt-2 space-y-1 text-xs text-muted">
                <li>{selectedPlan.max_children} children</li>
                <li>{selectedPlan.max_routes} routes / vehicles</li>
                <li>{selectedPlan.monthly_sms_limit} SMS / month</li>
                <li>
                  Automated SMS{" "}
                  {selectedPlan.automated_sms_enabled
                    ? "included"
                    : "not included"}
                </li>
              </ul>
            </div>
            {cyclePrice(selectedPlan, billingCycle) > 0 ? (
              <>
                {checkout ? (
                  <div className="rounded-md border border-line p-3 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-sm font-medium text-foreground">
                        M-Pesa payment
                      </p>
                      <span
                        className={
                          checkoutStatusCopy[checkout.status].className
                        }
                      >
                        {checkoutStatusCopy[checkout.status].label}
                      </span>
                    </div>
                    <p className="mt-1 text-muted">
                      {checkout.phone} · {formatKes(checkout.amountKes)}
                    </p>
                    {checkout.status === "pending" ? (
                      <p className="mt-2 leading-5 text-muted">
                        {checkout.customerMessage}
                      </p>
                    ) : null}
                    {checkout.status === "success" ? (
                      <p className="mt-2 text-paid">
                        Payment received - your plan is now active.
                      </p>
                    ) : null}
                    {checkout.receipt ? (
                      <p className="mt-1 font-mono text-muted">
                        {checkout.receipt}
                      </p>
                    ) : null}
                    {checkout.resultDesc &&
                    checkout.status !== "pending" &&
                    checkout.status !== "success" ? (
                      <p className="mt-2 leading-5 text-muted">
                        {checkout.resultDesc}
                      </p>
                    ) : null}
                  </div>
                ) : (
                  <Field
                    label="M-Pesa phone"
                    htmlFor="checkout-phone"
                    hint="The prompt is sent to this number."
                  >
                    <Input
                      id="checkout-phone"
                      type="tel"
                      value={payPhone}
                      onChange={(event) => setPayPhone(event.target.value)}
                      placeholder="2547..."
                    />
                  </Field>
                )}
                <p className="text-xs leading-5 text-muted">
                  Paying sends an M-Pesa prompt to your phone. Your plan
                  activates automatically once you approve it.
                </p>
                <div className="flex flex-col-reverse gap-2 border-t border-line pt-4 sm:flex-row sm:justify-end">
                  <Button
                    variant="secondary"
                    onClick={() => setSelectedPlan(null)}
                    disabled={paying}
                  >
                    Close
                  </Button>
                  {!checkout ? (
                    <Button
                      onClick={() => void handlePay()}
                      disabled={paying || !payPhone.trim()}
                    >
                      {paying
                        ? "Sending prompt..."
                        : `Pay ${formatKes(cyclePrice(selectedPlan, billingCycle))} with M-Pesa`}
                    </Button>
                  ) : null}
                </div>
              </>
            ) : (
              <>
                <p className="text-xs leading-5 text-muted">
                  Submitting sends a request to the platform admin. Your plan
                  changes once they confirm it.
                </p>
                <div className="flex flex-col-reverse gap-2 border-t border-line pt-4 sm:flex-row sm:justify-end">
                  <Button
                    variant="secondary"
                    onClick={() => setSelectedPlan(null)}
                    disabled={requesting}
                  >
                    Cancel
                  </Button>
                  <Button
                    onClick={() => void handleRequestUpgrade()}
                    disabled={requesting}
                  >
                    {requesting ? "Sending request..." : "Request upgrade"}
                  </Button>
                </div>
              </>
            )}
          </div>
        </Modal>
      ) : null}
    </div>
  );
}
