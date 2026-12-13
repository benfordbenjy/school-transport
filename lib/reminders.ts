export async function queueReminder(childId: string): Promise<void> {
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
}
