import type { OperatorRow, SubscriptionPlanRow } from "@/types/database";

export type EffectiveSubscriptionStatus =
  | "trial"
  | "active"
  | "past_due"
  | "suspended";

export interface PlanAccess {
  planName: string;
  maxChildren: number;
  maxRoutes: number;
  automatedSmsEnabled: boolean;
  status: EffectiveSubscriptionStatus;
  blocked: boolean;
  blockReason: string | null;
}

export function resolvePlanAccess(
  operator: OperatorRow | null,
  plan: SubscriptionPlanRow | null,
  now = new Date(),
): PlanAccess {
  const rawStatus = operator?.subscription_status ?? "trial";
  const trialEndsAt = operator?.trial_ends_at ?? null;
  const trialExpired =
    rawStatus === "trial" &&
    Boolean(trialEndsAt) &&
    new Date(trialEndsAt as string).getTime() <= now.getTime();
  const status: EffectiveSubscriptionStatus = trialExpired
    ? "past_due"
    : rawStatus;
  const blocked = status === "suspended" || status === "past_due";
  const blockReason = blocked
    ? status === "suspended"
      ? "Your account is suspended. Contact the platform admin to reactivate it."
      : trialExpired
        ? "Your free trial has ended. Choose a plan on the Plans & Billing page to continue."
        : "Your subscription is past due. Choose a plan on the Plans & Billing page to continue."
    : null;

  return {
    planName: plan?.name ?? "Free Trial",
    maxChildren: plan?.max_children ?? 5,
    maxRoutes: plan?.max_routes ?? 1,
    automatedSmsEnabled: !blocked && (plan?.automated_sms_enabled ?? false),
    status,
    blocked,
    blockReason,
  };
}
