"use client";

import { useEffect, useState } from "react";
import { useOperator } from "@/components/providers/operator-provider";
import { createClient } from "@/lib/supabase/client";
import {
  DEFAULT_SMS_LIMIT,
  buildSmsUsage,
  startOfUtcMonth,
  type SmsUsageSummary,
} from "@/lib/sms-usage";
import { useLiveVersion } from "@/lib/use-live-version";
import { cn } from "@/lib/utils";

export function SmsUsageMeter({ className }: { className?: string }) {
  const { operator, plan } = useOperator();
  const liveVersion = useLiveVersion();
  const [usage, setUsage] = useState<SmsUsageSummary | null>(null);

  useEffect(() => {
    if (!operator) return;
    const operatorId = operator.id;
    let cancelled = false;

    async function load() {
      const { count } = await createClient()
        .from("sms_logs")
        .select("id", { count: "exact", head: true })
        .eq("operator_id", operatorId)
        .gte("created_at", startOfUtcMonth())
        .in("status", ["sent", "delivered"]);
      if (!cancelled) {
        setUsage(
          buildSmsUsage(
            count ?? 0,
            plan?.monthly_sms_limit ?? DEFAULT_SMS_LIMIT,
          ),
        );
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [operator, plan, liveVersion]);

  const used = usage?.used ?? 0;
  const limit = usage?.limit ?? plan?.monthly_sms_limit ?? DEFAULT_SMS_LIMIT;
  const percent = usage?.percent ?? 0;
  const tone =
    percent >= 100 ? "bg-overdue" : percent >= 80 ? "bg-due" : "bg-paid";

  return (
    <div className={cn("rounded-lg border border-line bg-card p-3", className)}>
      <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
        <p className="font-medium text-foreground">Monthly SMS quota</p>
        <span className="tabular-nums text-muted">
          {used} / {limit} SMS used this month
        </span>
      </div>
      <div className="mt-2 h-2 overflow-hidden rounded-full bg-background">
        <div
          className={cn("h-full rounded-full transition-all", tone)}
          style={{ width: `${percent}%` }}
        />
      </div>
      {percent >= 100 ? (
        <p className="mt-1.5 text-[11px] text-overdue">
          You have reached your plan&apos;s monthly SMS limit. Upgrade your plan
          to send more.
        </p>
      ) : percent >= 80 ? (
        <p className="mt-1.5 text-[11px] text-due">
          {Math.max(0, limit - used)} SMS left this month.
        </p>
      ) : null}
    </div>
  );
}
