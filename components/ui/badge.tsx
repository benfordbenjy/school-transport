import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export type BadgeTone = "neutral" | "paid" | "due" | "overdue" | "info";

const tones: Record<BadgeTone, string> = {
  neutral: "border-line bg-background text-muted",
  paid: "border-paid/20 bg-paid/10 text-paid",
  due: "border-due/20 bg-due/10 text-due",
  overdue: "border-overdue/20 bg-overdue/10 text-overdue",
  info: "border-sky-200 bg-sky-50 text-sky-700",
};

export function Badge({
  tone = "neutral",
  children,
  className,
}: {
  tone?: BadgeTone;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium whitespace-nowrap",
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}
