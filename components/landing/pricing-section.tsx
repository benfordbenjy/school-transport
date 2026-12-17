"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, Check, Lock, MessageCircle } from "lucide-react";
import type {
  PaidBillingCycle,
  SubscriptionPlanRow,
} from "@/types/database";
import { formatKes } from "@/lib/format";
import { SITE_WHATSAPP_DISPLAY, SITE_WHATSAPP_URL } from "@/lib/site";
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
          <p className="text-xs font-bold tracking-wide text-[#2563eb] uppercase">
            Pricing
          </p>
          <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-[#0a1020] md:text-3xl">
            Simple plans for every fleet size
          </h2>
          <p className="mt-2 text-sm leading-6 text-[#5a6478]">
            Live prices from the platform. Every account starts with a 14-day
            free trial.
          </p>
        </div>
        <div className="inline-flex self-start rounded-full border border-[rgba(15,23,42,0.12)] bg-white p-1 md:self-auto">
          {(["monthly", "termly"] as const).map((option) => (
            <button
              key={option}
              type="button"
              onClick={() => setCycle(option)}
              aria-pressed={cycle === option}
              className={cn(
                "h-10 rounded-full px-4 text-xs font-semibold capitalize transition-colors",
                cycle === option
                  ? "bg-[#3b6cf4] text-white"
                  : "text-[#5a6478] hover:text-[#0a1020]",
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
              className="landing-card flex flex-col rounded-2xl p-5"
            >
              <h3 className="text-sm font-extrabold text-[#0a1020]">
                {tier.name}
              </h3>
              <p className="mt-1 text-xs text-[#5a6478]">{tier.note}</p>
              <p className="mt-3 text-lg font-bold text-[#0a1020]">
                Ask for pricing
              </p>
              <Link
                href="/signup"
                className="mt-5 flex h-12 items-center justify-center gap-2 rounded-lg border border-[rgba(15,23,42,0.12)] bg-white text-sm font-semibold text-[#0a1020] hover:bg-[#f4f7fc]"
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
                className="landing-card flex flex-col rounded-2xl p-5"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-extrabold text-[#0a1020]">
                    {plan.name}
                  </h3>
                  {plan.is_default ? (
                    <span className="rounded-full border border-[#3b6cf426] bg-[#3b6cf414] px-2.5 py-0.5 text-[11px] font-semibold text-[#2563eb]">
                      Most popular
                    </span>
                  ) : null}
                </div>
                <p className="mt-3 text-2xl font-extrabold tabular-nums text-[#0a1020]">
                  {unavailable
                    ? "Not offered"
                    : formatKes(cyclePrice(plan, cycle))}
                  {unavailable ? null : (
                    <span className="text-xs font-medium text-[#5a6478]">
                      {" "}
                      /{" "}
                      {cycle === "monthly"
                        ? "month"
                        : `${plan.term_duration_days ?? 100}-day term`}
                    </span>
                  )}
                </p>
                {cycle === "termly" && termSavings(plan) > 0 ? (
                  <p className="mt-1 text-xs font-semibold text-[#059669]">
                    Save {formatKes(termSavings(plan))} vs monthly
                  </p>
                ) : null}
                <ul className="mt-4 flex-1 space-y-1.5 text-sm text-[#5a6478]">
                  <li>{plan.max_children} children</li>
                  <li>{plan.max_routes} routes / vehicles</li>
                  <li>{plan.monthly_sms_limit} SMS / month</li>
                  <li className="flex items-center gap-1.5">
                    {plan.automated_sms_enabled ? (
                      <Check className="h-3.5 w-3.5 text-[#10b981]" />
                    ) : (
                      <Lock className="h-3.5 w-3.5" />
                    )}
                    Automated SMS{" "}
                    {plan.automated_sms_enabled ? "included" : "not included"}
                  </li>
                </ul>
                <Link
                  href="/signup"
                  className="landing-btn-primary mt-5 flex h-12 items-center justify-center gap-2 rounded-lg text-sm font-semibold"
                >
                  Start Free Trial
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </article>
            );
          })}
        </div>
      )}

      <p className="mt-4 flex flex-wrap items-center gap-1.5 text-xs text-[#5a6478]">
        <MessageCircle className="h-3.5 w-3.5 text-[#10b981]" />
        Questions about a plan? WhatsApp support on{" "}
        <a
          href={SITE_WHATSAPP_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="font-semibold text-[#2563eb] hover:underline"
        >
          {SITE_WHATSAPP_DISPLAY}
        </a>
        .
      </p>
    </section>
  );
}
