"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, Check, Lock } from "lucide-react";
import type {
  PaidBillingCycle,
  SubscriptionPlanRow,
} from "@/types/database";
import { formatKes } from "@/lib/format";
import { cn } from "@/lib/utils";

function cyclePrice(
  plan: SubscriptionPlanRow,
  cycle: PaidBillingCycle,
): number {
  return cycle === "monthly"
    ? (plan.monthly_price_kes ?? 0)
    : (plan.termly_price_kes ?? 0);
}

function termSavings(plan: SubscriptionPlanRow): number {
  if (plan.monthly_price_kes <= 0 || plan.termly_price_kes <= 0) return 0;
  const monthsInTerm = (plan.term_duration_days ?? 100) / 30;
  return Math.max(
    0,
    Math.round(plan.monthly_price_kes * monthsInTerm - plan.termly_price_kes),
  );
}

const fallbackTiers = [
  { name: "Free Trial", note: "14 days to explore the workspace" },
  { name: "Starter Shuttle", note: "For small shuttles and single routes" },
  { name: "Fleet Pro", note: "For growing fleets and many children" },
];

export function PricingSection({ plans }: { plans: SubscriptionPlanRow[] }) {
  const [cycle, setCycle] = useState<PaidBillingCycle>("monthly");

  return (
    <section
      id="pricing"
      className="mx-auto w-full max-w-6xl scroll-mt-20 px-4 py-10 md:px-8 md:py-14"
    >
      <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div className="max-w-2xl">
          <p className="text-xs font-medium tracking-wide text-paid uppercase">
            Pricing
          </p>
          <h2 className="mt-1 text-2xl font-semibold tracking-tight text-foreground md:text-3xl">
            Simple plans for every fleet size
          </h2>
          <p className="mt-2 text-sm leading-6 text-muted">
            Live prices from the platform. Every account starts with a 14-day
            free trial.
          </p>
        </div>
        <div className="inline-flex self-start rounded-full border border-line bg-card p-1 md:self-auto">
          {(["monthly", "termly"] as const).map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => setCycle(option)}
              aria-pressed={cycle === option}
              className={cn(
                "h-10 rounded-full px-4 text-xs font-medium capitalize transition-colors",
                cycle === option
                  ? "bg-paid text-white"
                  : "text-muted hover:text-foreground",
              )}
            >
              {option === "monthly" ? "Monthly (30 Days)" : "Termly (100 Days)"}
            </button>
          ))}
        </div>
      </div>

      {plans.length === 0 ? (
        <div className="mt-6 grid gap-4 md:grid-cols-3">
          {fallbackTiers.map((tier) => (
            <article
              key={tier.name}
              className="flex flex-col rounded-xl border border-line bg-card p-5"
            >
              <h3 className="text-sm font-semibold text-foreground">
                {tier.name}
              </h3>
              <p className="mt-1 text-xs text-muted">{tier.note}</p>
              <p className="mt-3 text-lg font-semibold text-foreground">
                Ask for pricing
              </p>
              <Link
                href="/signup"
                className="mt-5 flex h-12 items-center justify-center gap-2 rounded-md border border-line text-sm font-medium text-foreground hover:bg-background"
              >
                Start free trial
                <ArrowRight className="h-4 w-4" />
              </Link>
            </article>
          ))}
        </div>
      ) : (
        <div className="mt-6 grid gap-4 md:grid-cols-3">
          {plans.map((plan) => {
            const unavailable =
              cycle === "termly" && (plan.termly_price_kes ?? 0) <= 0;
            return (
              <article
                key={plan.id}
                className="flex flex-col rounded-xl border border-line bg-card p-5"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-semibold text-foreground">
                    {plan.name}
                  </h3>
                  {plan.is_default ? (
                    <span className="rounded-full border border-paid/20 bg-paid/10 px-2.5 py-0.5 text-[11px] font-medium text-paid">
                      Most popular
                    </span>
                  ) : null}
                </div>
                <p className="mt-3 text-2xl font-semibold tabular-nums text-foreground">
                  {unavailable
                    ? "Not offered"
                    : formatKes(cyclePrice(plan, cycle))}
                  {unavailable ? null : (
                    <span className="text-xs font-normal text-muted">
                      {" "}
                      /{" "}
                      {cycle === "monthly"
                        ? "month"
                        : `${plan.term_duration_days ?? 100}-day term`}
                    </span>
                  )}
                </p>
                {cycle === "termly" && termSavings(plan) > 0 ? (
                  <p className="mt-1 text-xs font-medium text-paid">
                    Save {formatKes(termSavings(plan))} vs monthly
                  </p>
                ) : null}
                <ul className="mt-4 flex-1 space-y-1.5 text-sm text-muted">
                  <li>{plan.max_children} children</li>
                  <li>{plan.max_routes} routes / vehicles</li>
                  <li>{plan.monthly_sms_limit} SMS / month</li>
                  <li className="flex items-center gap-1.5">
                    {plan.automated_sms_enabled ? (
                      <Check className="h-3.5 w-3.5 text-paid" />
                    ) : (
                      <Lock className="h-3.5 w-3.5" />
                    )}
                    Automated SMS{" "}
                    {plan.automated_sms_enabled ? "included" : "not included"}
                  </li>
                </ul>
                <Link
                  href="/signup"
                  className="mt-5 flex h-12 items-center justify-center gap-2 rounded-md bg-foreground text-sm font-medium text-white hover:bg-foreground/90"
                >
                  Start Free Trial
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
