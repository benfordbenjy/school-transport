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
import type { SubscriptionPlanRow } from "@/types/database";
import { formatKes } from "@/lib/format";
import { createClient } from "@/lib/supabase/client";
import { startOfUtcMonth } from "@/lib/sms-usage";
import { useOperator } from "@/components/providers/operator-provider";
import { resolvePlanAccess } from "@/lib/plan";
import { useAutoDismiss } from "@/lib/use-auto-dismiss";
import { useLiveVersion } from "@/lib/use-live-version";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";
import { PageHeader } from "@/components/layout/page-header";

interface UsageCounts {
  children: number;
  routes: number;
  smsUsed: number;
}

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
  const liveVersion = useLiveVersion();
  const [plans, setPlans] = useState<SubscriptionPlanRow[]>([]);
  const [counts, setCounts] = useState<UsageCounts | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [selectedPlan, setSelectedPlan] =
    useState<SubscriptionPlanRow | null>(null);
  const [requesting, setRequesting] = useState(false);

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
        <p className="rounded-lg border border-line bg-card px-4 py-8 text-center text-sm text-muted">
          Loading your subscription...
        </p>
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
                  {formatKes(plan?.price_kes ?? 0)} /{" "}
                  {plan?.billing_interval ?? "month"}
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
                        {formatKes(tier.price_kes)}
                        <span className="text-xs font-normal text-muted">
                          {" "}
                          / {tier.billing_interval}
                        </span>
                      </p>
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
                          onClick={() => setSelectedPlan(tier)}
                          disabled={requested}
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
                {formatKes(selectedPlan.price_kes)}
                <span className="text-xs font-normal text-muted">
                  {" "}
                  / {selectedPlan.billing_interval}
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
            <p className="text-xs leading-5 text-muted">
              Submitting sends a request to the platform admin. Your plan
              changes once they confirm it - nothing is charged from this
              screen.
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
          </div>
        </Modal>
      ) : null}
    </div>
  );
}
