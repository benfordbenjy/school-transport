import type { PaymentStatus } from "@/types";
import { paymentStatusLabels } from "@/lib/format";
import { Badge, type BadgeTone } from "./badge";

const tones: Record<PaymentStatus, BadgeTone> = {
  paid: "paid",
  partial: "due",
  due_soon: "due",
  overdue: "overdue",
  pending: "neutral",
};

export function PaymentStatusBadge({ status }: { status: PaymentStatus }) {
  return <Badge tone={tones[status]}>{paymentStatusLabels[status]}</Badge>;
}
