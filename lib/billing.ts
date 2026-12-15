export type LedgerStatus =
  | "CLEARED"
  | "PARTIAL"
  | "DUE_SOON"
  | "OVERDUE"
  | "UPCOMING";

export interface LedgerPayment {
  period: string;
  paid_kes: number;
}

export interface LedgerInput {
  feeKes: number;
  nextDueDate: string | null;
  payments: LedgerPayment[];
  today?: Date;
}

export interface LedgerEntry {
  expectedKes: number;
  appliedKes: number;
  balanceKes: number;
  creditKes: number;
  status: LedgerStatus;
  paymentStatus: "paid" | "partial" | "due_soon" | "overdue" | "pending";
  nextDueDate: string | null;
}

const paymentStatusByLedger: Record<
  LedgerStatus,
  LedgerEntry["paymentStatus"]
> = {
  CLEARED: "paid",
  PARTIAL: "partial",
  DUE_SOON: "due_soon",
  OVERDUE: "overdue",
  UPCOMING: "pending",
};

function periodOf(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

function daysUntil(dateIso: string, today: Date): number {
  const due = new Date(`${dateIso.slice(0, 10)}T00:00:00`);
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.round((due.getTime() - start.getTime()) / 86400000);
}

export interface WaterfallChild {
  childId: string;
  childName: string;
  balanceKes: number;
  feeKes: number;
}

export interface WaterfallSplit {
  childId: string;
  childName: string;
  amountKes: number;
}

export function splitWaterfall(
  children: WaterfallChild[],
  amountKes: number,
): WaterfallSplit[] {
  const ranked = [...children].sort(
    (a, b) =>
      b.balanceKes - a.balanceKes || a.childName.localeCompare(b.childName),
  );
  const withBalance = ranked.filter((child) => child.balanceKes > 0);
  const splits: WaterfallSplit[] = [];
  let remaining = Math.max(0, Math.round(amountKes));

  for (const child of withBalance) {
    if (remaining <= 0) break;
    const take = Math.min(remaining, child.balanceKes);
    if (take <= 0) continue;
    splits.push({
      childId: child.childId,
      childName: child.childName,
      amountKes: take,
    });
    remaining -= take;
  }

  if (remaining > 0 && ranked.length > 0) {
    const target = ranked[0];
    const existing = splits.find((split) => split.childId === target.childId);
    if (existing) {
      existing.amountKes += remaining;
    } else {
      splits.push({
        childId: target.childId,
        childName: target.childName,
        amountKes: remaining,
      });
    }
  }

  return splits;
}

export function splitEvenly(
  children: WaterfallChild[],
  amountKes: number,
): WaterfallSplit[] {
  const ranked = [...children].sort((a, b) =>
    a.childName.localeCompare(b.childName),
  );
  const remainingBalance = new Map(
    ranked.map((child) => [child.childId, child.balanceKes]),
  );
  const allocated = new Map<string, number>();
  let remaining = Math.max(0, Math.round(amountKes));

  while (remaining > 0) {
    const owing = ranked.filter(
      (child) => (remainingBalance.get(child.childId) ?? 0) > 0,
    );
    if (owing.length === 0) break;
    const share = Math.max(1, Math.floor(remaining / owing.length));
    for (const child of owing) {
      if (remaining <= 0) break;
      const available = remainingBalance.get(child.childId) ?? 0;
      const take = Math.min(share, available, remaining);
      if (take <= 0) continue;
      remainingBalance.set(child.childId, available - take);
      allocated.set(child.childId, (allocated.get(child.childId) ?? 0) + take);
      remaining -= take;
    }
  }

  if (remaining > 0) {
    const target = ranked[0];
    if (target) {
      allocated.set(
        target.childId,
        (allocated.get(target.childId) ?? 0) + remaining,
      );
    }
  }

  return ranked
    .filter((child) => (allocated.get(child.childId) ?? 0) > 0)
    .map((child) => ({
      childId: child.childId,
      childName: child.childName,
      amountKes: allocated.get(child.childId) ?? 0,
    }));
}

export function computeLedger({
  feeKes,
  nextDueDate,
  payments,
  today = new Date(),
}: LedgerInput): LedgerEntry {
  const current = periodOf(today);
  const paidByPeriod = new Map<string, number>();
  for (const payment of payments) {
    paidByPeriod.set(
      payment.period,
      (paidByPeriod.get(payment.period) ?? 0) + payment.paid_kes,
    );
  }

  let credit = 0;
  const priorPeriods = [...paidByPeriod.keys()]
    .filter((period) => period < current)
    .sort();
  for (const period of priorPeriods) {
    const available = (paidByPeriod.get(period) ?? 0) + credit;
    credit = Math.max(0, available - feeKes);
  }

  const appliedKes = (paidByPeriod.get(current) ?? 0) + credit;
  const balanceKes = Math.max(0, feeKes - appliedKes);
  const creditKes = Math.max(0, appliedKes - feeKes);

  let status: LedgerStatus;
  if (feeKes === 0 || balanceKes === 0) {
    status = "CLEARED";
  } else if (nextDueDate && daysUntil(nextDueDate, today) < 0) {
    status = "OVERDUE";
  } else if (appliedKes > 0) {
    status = "PARTIAL";
  } else if (nextDueDate && daysUntil(nextDueDate, today) <= 5) {
    status = "DUE_SOON";
  } else {
    status = "UPCOMING";
  }

  return {
    expectedKes: feeKes,
    appliedKes,
    balanceKes,
    creditKes,
    status,
    paymentStatus: paymentStatusByLedger[status],
    nextDueDate,
  };
}
