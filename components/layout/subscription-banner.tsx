"use client";

import Link from "next/link";
import { useOperator } from "@/components/providers/operator-provider";
import { resolvePlanAccess } from "@/lib/plan";

export function SubscriptionBanner() {
  const { operator, plan } = useOperator();
  const access = resolvePlanAccess(operator, plan);
  if (!access.blocked && access.status !== "past_due") return null;

  return (
    <div
      className={`border-b px-4 py-2 text-xs md:px-8 ${
        access.blocked
          ? "border-overdue/20 bg-overdue/5 text-overdue"
          : "border-due/20 bg-due/5 text-due"
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span>
          {access.blocked
            ? access.blockReason
            : "Your subscription is past due. Contact the platform admin to keep automated reminders."}
        </span>
        <Link
          href="/plans"
          className="font-medium underline underline-offset-2"
        >
          View plans
        </Link>
      </div>
    </div>
  );
}
