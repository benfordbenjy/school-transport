import type { OperatorRow, SubscriptionPlanRow } from "@/types/database";

export type EffectiveSubscriptionStatus =
  | "trial"
  | "active"
  | "past_due"
  | "suspended"
  | "trial_expired";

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
    ? "trial_expired"
    : rawStatus;
  const blocked = status === "suspended" || status === "trial_expired";
  const blockReason = blocked
    ? status === "suspended"
      ? "Your account is suspended. Contact the platform admin to reactivate it."
      : "Your free trial has ended. Contact the platform admin to choose a plan."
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
