import type { PaymentMethodRow, ReminderTrigger } from "@/types/database";
import { formatKes } from "@/lib/format";

export interface ReminderTriggerConfig {
  trigger: ReminderTrigger;
  label: string;
  dayOffset: number;
  description: string;
}

export const REMINDER_TRIGGERS: ReminderTriggerConfig[] = [
  {
    trigger: "five_days_before",
    label: "5 days before due",
    dayOffset: 5,
    description: "Heads-up before the next due date.",
  },
  {
    trigger: "on_due_date",
    label: "On due date",
    dayOffset: 0,
    description: "Sent the morning the fee is due.",
  },
  {
    trigger: "three_days_overdue",
    label: "3 days overdue",
    dayOffset: -3,
    description: "First nudge after the due date.",
  },
  {
    trigger: "seven_days_overdue",
    label: "7 days overdue",
    dayOffset: -7,
    description: "Final reminder for the week.",
  },
];

export const DEFAULT_REMINDER_TEMPLATES: Record<ReminderTrigger, string> = {
  five_days_before:
    "Habari {parent_name}, {child_name}'s transport fee of {amount_due} is due on {due_date}. {payment_instructions} Asante, {shuttle_name}.",
  on_due_date:
    "Habari {parent_name}, {child_name}'s transport fee of {amount_due} is due today ({due_date}). {payment_instructions} Asante, {shuttle_name}.",
  three_days_overdue:
    "Habari {parent_name}, {child_name}'s transport fee of {amount_due} was due on {due_date} and is now overdue. {payment_instructions} Asante, {shuttle_name}.",
  seven_days_overdue:
    "Habari {parent_name}, a final reminder that {child_name}'s transport fee of {amount_due} is overdue since {due_date}. {payment_instructions} Asante, {shuttle_name}.",
};

export const ON_DEMAND_REMINDER_TEMPLATE =
  "Habari {parent_name}, {child_name}'s transport balance is {amount_due}. {payment_instructions} Asante, {shuttle_name}.";

export const REMINDER_PLACEHOLDERS = [
  "{parent_name}",
  "{child_name}",
  "{amount_due}",
  "{due_date}",
  "{payment_instructions}",
  "{shuttle_name}",
];

export interface ReminderTemplateValues {
  parentName: string;
  childName: string;
  amountDueKes: number;
  dueDate: string | null;
  paymentInstructions: string;
  shuttleName: string;
}

export function formatDateLabel(iso: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Africa/Nairobi",
  }).format(new Date(`${iso.slice(0, 10)}T00:00:00+03:00`));
}

export function renderReminderTemplate(
  template: string,
  values: ReminderTemplateValues,
): string {
  const replacements: Record<string, string> = {
    "{parent_name}": values.parentName,
    "{child_name}": values.childName,
    "{amount_due}": formatKes(values.amountDueKes),
    "{due_date}": values.dueDate ? formatDateLabel(values.dueDate) : "soon",
    "{payment_instructions}": values.paymentInstructions,
    "{shuttle_name}": values.shuttleName,
  };

  let message = template;
  for (const [placeholder, value] of Object.entries(replacements)) {
    message = message.split(placeholder).join(value);
  }
  return message.replace(/\s+/g, " ").trim();
}

export function buildPaymentInstructions(
  method: PaymentMethodRow | null,
  childCode: string,
  parentPhone: string,
): string {
  if (!method) return "Contact us for payment details.";
  if (method.kind === "paybill") {
    const account =
      method.paybill_account_rule === "parent_phone"
        ? parentPhone.replace(/\D/g, "")
        : childCode;
    return `Pay via M-Pesa Paybill ${method.paybill_number ?? ""}, account ${account}.`;
  }
  return `Pay via M-Pesa Buy Goods Till ${method.till_number ?? ""}.`;
}

export function childPaymentCode(child: {
  payment_code: string | null;
  id: string;
}): string {
  return child.payment_code ?? `CH-${child.id.slice(0, 3).toUpperCase()}`;
}

export function triggerForDays(days: number): ReminderTrigger | null {
  return (
    REMINDER_TRIGGERS.find((config) => config.dayOffset === days)?.trigger ??
    null
  );
}

function nairobiDateParts(date: Date): {
  year: number;
  month: number;
  day: number;
} {
  const shifted = new Date(date.getTime() + 3 * 3600_000);
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth(),
    day: shifted.getUTCDate(),
  };
}

export function startOfNairobiDay(date: Date): Date {
  const { year, month, day } = nairobiDateParts(date);
  return new Date(Date.UTC(year, month, day) - 3 * 3600_000);
}

export function daysUntilDue(dateIso: string, today = new Date()): number {
  const due = new Date(`${dateIso.slice(0, 10)}T00:00:00Z`);
  const { year, month, day } = nairobiDateParts(today);
  return Math.round(
    (due.getTime() - Date.UTC(year, month, day)) / 86_400_000,
  );
}
