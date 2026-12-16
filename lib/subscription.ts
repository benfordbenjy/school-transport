import type { OperatorBillingCycle, OperatorRow } from "@/types/database";

export const MONTHLY_DURATION_DAYS = 30;
export const DEFAULT_TERM_DURATION_DAYS = 100;

export type SubscriptionFields = Pick<
  OperatorRow,
  | "subscription_status"
  | "billing_cycle"
  | "subscription_expires_at"
  | "trial_ends_at"
>;

export interface OperatorSubscriptionState {
  isExpired: boolean;
  daysRemaining: number;
  effectiveStatus: "trial" | "active" | "past_due" | "suspended";
  expiresAt: string | null;
  billingCycle: OperatorBillingCycle;
}

export function getOperatorSubscriptionState(
  operator: SubscriptionFields | null,
  now = new Date(),
): OperatorSubscriptionState {
  const expiresAt =
    operator?.subscription_expires_at ?? operator?.trial_ends_at ?? null;
  const expiryTime = expiresAt ? new Date(expiresAt).getTime() : null;
  const isExpired = expiryTime !== null && expiryTime <= now.getTime();
  const daysRemaining =
    expiryTime === null
      ? 0
      : Math.max(0, Math.ceil((expiryTime - now.getTime()) / 86_400_000));

  return {
    isExpired,
    daysRemaining,
    effectiveStatus: isExpired
      ? "past_due"
      : (operator?.subscription_status ?? "trial"),
    expiresAt,
    billingCycle: operator?.billing_cycle ?? "trial",
  };
}

export function isSubscriptionActive(
  state: OperatorSubscriptionState,
): boolean {
  return state.effectiveStatus === "active" || state.effectiveStatus === "trial";
}

export function expiryWithExtension(
  currentExpiry: string | null,
  days: number,
  now = new Date(),
): Date {
  const current = currentExpiry ? new Date(currentExpiry).getTime() : 0;
  const base = Math.max(now.getTime(), current);
  return new Date(base + Math.max(0, days) * 86_400_000);
}
