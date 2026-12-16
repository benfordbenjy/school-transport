import type { OperatorRow, SubscriptionPlanRow } from "@/types/database";
import { getOperatorSubscriptionState } from "@/lib/subscription";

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
  const state = getOperatorSubscriptionState(operator, now);
  const status: EffectiveSubscriptionStatus = state.effectiveStatus;
  const blocked = status === "suspended" || status === "past_due";
  const blockReason = blocked
    ? status === "suspended"
      ? "Your account is suspended. Contact the platform admin to reactivate it."
      : state.billingCycle === "trial"
        ? "Your free trial has ended. Choose a plan on the Plans & Billing page to continue."
        : "Your subscription has expired. Renew on the Plans & Billing page to continue."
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
