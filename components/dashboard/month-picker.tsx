"use client";

import { useState } from "react";
import {
  CalendarDays,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import { MONTH_NAMES, formatPeriodLabel } from "@/lib/format";
import { cn } from "@/lib/utils";

function currentPeriodValue(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
}

export function MonthPicker({
  value,
  onChange,
}: {
  value: string;
  onChange: (period: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const [viewYear, setViewYear] = useState(() => Number(value.split("-")[0]));
  const current = currentPeriodValue();

  function toggle() {
    setViewYear(Number(value.split("-")[0]));
    setOpen((previous) => !previous);
  }

  function selectMonth(monthIndex: number) {
    onChange(`${viewYear}-${String(monthIndex + 1).padStart(2, "0")}`);
    setOpen(false);
  }

  return (
    <div className="relative">
      <button
        type="button"
        onClick={toggle}
        aria-expanded={open}
        aria-haspopup="dialog"
        className="inline-flex h-12 items-center gap-1.5 rounded-full border border-line bg-card px-3 text-xs font-medium text-muted hover:text-foreground md:h-9"
      >
        <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
        {formatPeriodLabel(value)}
        <ChevronDown
          className={cn(
            "h-3.5 w-3.5 transition-transform",
            open && "rotate-180",
          )}
          aria-hidden="true"
        />
      </button>

      {open ? (
        <>
          <button
            type="button"
            aria-label="Close month picker"
            onClick={() => setOpen(false)}
            className="fixed inset-0 z-40 cursor-default"
          />
          <div
            role="dialog"
            aria-label="Choose month"
            className="absolute left-0 z-50 mt-2 w-[min(16rem,calc(100vw-2rem))] rounded-lg border border-line bg-card p-3 shadow-lg md:left-auto md:right-0"
          >
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => setViewYear((year) => year - 1)}
                aria-label="Previous year"
                className="flex h-10 w-10 items-center justify-center rounded-md text-muted hover:bg-background hover:text-foreground"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <p className="text-sm font-semibold tabular-nums text-foreground">
                {viewYear}
              </p>
              <button
                type="button"
                onClick={() => setViewYear((year) => year + 1)}
                aria-label="Next year"
                className="flex h-10 w-10 items-center justify-center rounded-md text-muted hover:bg-background hover:text-foreground"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
            <div className="mt-2 grid grid-cols-3 gap-1.5">
              {MONTH_NAMES.map((name, index) => {
                const period = `${viewYear}-${String(index + 1).padStart(2, "0")}`;
                const isSelected = period === value;
                const isCurrent = period === current;
                return (
                  <button
                    key={name}
                    type="button"
                    onClick={() => selectMonth(index)}
                    aria-pressed={isSelected}
                    className={cn(
                      "h-10 rounded-md text-xs font-medium transition-colors",
                      isSelected
                        ? "bg-paid text-white"
                        : isCurrent
                          ? "border border-paid/30 bg-paid/5 text-paid"
                          : "text-muted hover:bg-background hover:text-foreground",
                    )}
                  >
                    {name.slice(0, 3)}
                  </button>
                );
              })}
            </div>
            <button
              type="button"
              onClick={() => {
                onChange(current);
                setOpen(false);
              }}
              className="mt-2 w-full rounded-md px-2 py-1.5 text-xs font-medium text-paid hover:bg-paid/5"
            >
              Jump to this month
            </button>
          </div>
        </>
      ) : null}
    </div>
  );
}
