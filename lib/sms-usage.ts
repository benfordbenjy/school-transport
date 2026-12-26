export const DEFAULT_SMS_LIMIT = 30;

export interface SmsUsageSummary {
  used: number;
  limit: number;
  remaining: number;
  percent: number;
  periodStart: string;
}

export function startOfUtcMonth(now = new Date()): string {
  return new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1),
  ).toISOString();
}

export function buildSmsUsage(used: number, limit: number): SmsUsageSummary {
  const safeUsed = Math.max(0, used);
  const safeLimit = Math.max(0, limit);
  return {
    used: safeUsed,
    limit: safeLimit,
    remaining: Math.max(0, safeLimit - safeUsed),
    percent:
      safeLimit > 0
        ? Math.min(100, Math.round((safeUsed / safeLimit) * 100))
        : 100,
    periodStart: startOfUtcMonth(),
  };
}

// Statuses that consume an operator's monthly SMS quota. Failed and blocked
// rows must never eat up quota — only messages actually queued/sent/delivered.
export const SMS_QUOTA_STATUSES: ReadonlyArray<string> = [
  "queued",
  "sent",
  "delivered",
];

export function isQuotaConsumingStatus(status: string): boolean {
  return SMS_QUOTA_STATUSES.includes(status);
}
