import { type ReminderStatus } from "./sms-status";

export type QueueReminderResult = {
  status: ReminderStatus;
  errorReason?: string | null;
  errorCode?: string | null;
  logId?: string | null;
  createdAt?: string | null;
};

export async function queueReminder(childId: string): Promise<QueueReminderResult> {
  const response = await fetch("/api/sms/reminder", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ childId }),
  });

  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as {
      error?: string;
    } | null;
    throw new Error(payload?.error ?? `Reminder failed (${response.status}).`);
  }

  const data = (await response.json()) as QueueReminderResult;
  return data;
}
