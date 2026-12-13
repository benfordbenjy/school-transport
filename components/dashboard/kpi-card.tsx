import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatKes } from "@/lib/format";

export type KpiTone = "neutral" | "paid" | "due" | "overdue";

const tones: Record<KpiTone, string> = {
  neutral: "bg-background text-foreground",
  paid: "bg-paid/10 text-paid",
  due: "bg-due/10 text-due",
  overdue: "bg-overdue/10 text-overdue",
};

export function KpiCard({
  label,
  amountKes,
  hint,
  icon: Icon,
  tone = "neutral",
}: {
  label: string;
  amountKes: number;
  hint: string;
  icon: LucideIcon;
  tone?: KpiTone;
}) {
  return (
    <div className="rounded-lg border border-line bg-card p-4 md:p-5">
      <div className="flex items-start justify-between gap-3">
        <p className="text-sm text-muted">{label}</p>
        <span
          className={cn(
            "flex h-8 w-8 items-center justify-center rounded-md",
            tones[tone],
          )}
        >
          <Icon className="h-4 w-4" aria-hidden="true" />
        </span>
      </div>
      <p className="mt-3 text-2xl font-semibold tracking-tight tabular-nums text-foreground">
        {formatKes(amountKes)}
      </p>
      <p className="mt-1 text-xs text-muted">{hint}</p>
    </div>
  );
}
