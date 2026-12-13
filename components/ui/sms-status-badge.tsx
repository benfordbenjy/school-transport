import type { SmsStatus } from "@/types";
import { Badge, type BadgeTone } from "./badge";

const config: Record<SmsStatus, { tone: BadgeTone; label: string }> = {
  queued: { tone: "neutral", label: "Queued" },
  sent: { tone: "info", label: "Sent" },
  delivered: { tone: "paid", label: "Delivered" },
  failed: { tone: "overdue", label: "Failed" },
};

export function SmsStatusBadge({ status }: { status: SmsStatus }) {
  const { tone, label } = config[status];
  return (
    <Badge tone={tone}>
      <span className="h-1.5 w-1.5 rounded-full bg-current" />
      {label}
    </Badge>
  );
}
