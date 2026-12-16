"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Sparkles } from "lucide-react";
import type { SubscriptionPlanRow } from "@/types/database";
import { formatKes } from "@/lib/format";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Modal } from "@/components/ui/modal";

export interface UpgradePromptState {
  title: string;
  message: string;
}

export function UpgradePrompt({
  prompt,
  onClose,
}: {
  prompt: UpgradePromptState;
  onClose: () => void;
}) {
  const [plans, setPlans] = useState<SubscriptionPlanRow[]>([]);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      const { data } = await createClient()
        .from("subscription_plans")
        .select("*")
        .eq("is_active", true)
        .order("price_kes", { ascending: true });
      if (!cancelled) setPlans(data ?? []);
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <Modal
      open
      onClose={onClose}
      title={prompt.title}
      description="Plan upgrade"
    >
      <div className="space-y-4">
        <div className="flex items-start gap-3 rounded-md border border-due/20 bg-due/5 p-3">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-due/10 text-due">
            <Sparkles className="h-4 w-4" aria-hidden="true" />
          </span>
          <p className="text-xs leading-5 text-foreground">{prompt.message}</p>
        </div>

        {plans.length > 0 ? (
          <div>
            <p className="text-xs font-medium tracking-wide text-muted uppercase">
              Available plans
            </p>
            <ul className="mt-1 divide-y divide-line rounded-md border border-line">
              {plans.map((plan) => (
                <li
                  key={plan.id}
                  className="flex items-center justify-between gap-2 px-3 py-2 text-xs"
                >
                  <div>
                    <p className="font-medium text-foreground">{plan.name}</p>
                    <p className="text-muted">
                      {plan.max_children} children · {plan.max_routes} routes
                      {plan.automated_sms_enabled ? " · SMS" : ""}
                    </p>
                  </div>
                  <span className="shrink-0 tabular-nums text-foreground">
                    {formatKes(plan.price_kes)}/{plan.billing_interval}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ) : null}

        <p className="text-xs leading-5 text-muted">
          Contact the platform admin to change your plan - your existing data
          stays exactly as it is.
        </p>

        <div className="flex flex-col-reverse gap-2 border-t border-line pt-4 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={onClose}>
            Got it
          </Button>
          <Link
            href="/plans"
            className="inline-flex h-12 items-center justify-center rounded-md bg-paid px-4 text-sm font-medium text-white hover:bg-paid/90 md:h-10"
          >
            View plans
          </Link>
        </div>
      </div>
    </Modal>
  );
}
