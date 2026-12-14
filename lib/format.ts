import type { PaymentStatus } from "@/types";

export function formatKes(amount: number): string {
  return `KES ${Math.round(amount)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ",")}`;
}

export function formatDateTime(iso: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: "Africa/Nairobi",
  }).format(new Date(iso));
}

export const paymentStatusLabels: Record<PaymentStatus, string> = {
  paid: "Cleared",
  partial: "Partial",
  overdue: "Overdue",
  due_soon: "Due soon",
  pending: "Pending",
};

export const MONTH_NAMES = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

export function formatPeriodLabel(period: string): string {
  const [year, month] = period.split("-").map(Number);
  const name = MONTH_NAMES[month - 1];
  return name ? `${name} ${year}` : period;
}
