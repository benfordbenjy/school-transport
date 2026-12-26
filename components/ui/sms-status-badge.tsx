import type { SmsStatus } from "@/types";
import { Badge, type BadgeTone } from "./badge";

const config: Record<SmsStatus, { tone: BadgeTone; label: string }> = {
  queued: { tone: "neutral", label: "Queued" },
  sent: { tone: "info", label: "Sent" },
  delivered: { tone: "paid", label: "Delivered" },
  failed: { tone: "overdue", label: "Failed" },
  blocked_no_provider: { tone: "overdue", label: "No Provider" },
  blocked_quota: { tone: "due", label: "Quota Reached" },
  blocked_no_credits: { tone: "due", label: "No Credits" },
  simulated_sandbox: { tone: "neutral", label: "Simulated" },
};

export function SmsStatusBadge({ status }: { status: SmsStatus }) {
  const entry = config[status] ?? config.failed;
  return (
    <Badge tone={entry.tone}>
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {entry.label}
    </Badge>
  );
}
