"use client";

import Link from "next/link";
import { useState } from "react";
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  MessageSquareText,
  ReceiptText,
  ShieldCheck,
  Smartphone,
} from "lucide-react";
import { formatKes } from "@/lib/format";
import { cn } from "@/lib/utils";

type PreviewStatus = "CLEARED" | "PARTIAL" | "OVERDUE";

const previewRows: Array<{
  name: string;
  route: string;
  status: PreviewStatus;
}> = [
  { name: "Zawadi Kamau", route: "Westlands - Parklands", status: "CLEARED" },
  { name: "Brian Omondi", route: "Karen - Langata", status: "PARTIAL" },
  { name: "Kevin Mutua", route: "Donholm - Embakasi", status: "OVERDUE" },
];

const statusStyles: Record<PreviewStatus, string> = {
  CLEARED: "border-paid/20 bg-paid/10 text-paid",
  PARTIAL: "border-due/20 bg-due/10 text-due",
  OVERDUE: "border-overdue/20 bg-overdue/10 text-overdue",
};

const smsPreview = {
  receipt: {
    label: "Receipt",
    message:
      "Payment received: KES 1,500 for Zawadi Kamau. M-Pesa receipt QGH4X7T2. Balance KES 0. Asante, Baraka Shuttle.",
  },
  overdue: {
    label: "Overdue",
    message:
      "Habari Wanjiku, Brian's transport fee of KES 2,500 is due on 5 Jan. Pay via Paybill 4163029, account CH-002. Asante, Baraka Shuttle.",
  },
};

const trustItems = [
  { label: "M-Pesa Paybill & Till", icon: Smartphone },
  { label: "Automatic SMS receipts", icon: MessageSquareText },
  { label: "Zero parent logins", icon: ShieldCheck },
];

export function HeroSection() {
  const [smsTab, setSmsTab] = useState<"receipt" | "overdue">("receipt");

  return (
    <section className="mx-auto w-full max-w-6xl px-4 pt-10 pb-12 md:px-8 md:pt-16 md:pb-16">
      <div className="grid gap-10 lg:grid-cols-[1.1fr_1fr] lg:items-center">
        <div className="landing-rise">
          <span className="inline-flex items-center gap-2 rounded-full border border-paid/20 bg-paid/10 px-3 py-1 text-xs font-medium text-paid">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            Operator-only · parents just pay and get SMS
          </span>
          <h1 className="mt-4 text-3xl font-semibold tracking-tight text-foreground md:text-5xl md:leading-[1.1]">
            Stop chasing parents for school transport fees.
          </h1>
          <p className="mt-4 max-w-xl text-sm leading-6 text-muted md:text-base md:leading-7">
            The workspace for Kenyan shuttle and school van owners: register
            children and routes, collect through your M-Pesa Paybill or Till,
            and let automatic SMS receipts and reminders do the follow-up.
            Parents never log in - they pay and read the SMS.
          </p>
          <div className="mt-6 flex flex-col gap-2 sm:flex-row">
            <Link
              href="/signup"
              className="inline-flex h-12 items-center justify-center gap-2 rounded-md bg-foreground px-5 text-sm font-medium text-white hover:bg-foreground/90"
            >
              Start 14-Day Free Trial
              <ArrowRight className="h-4 w-4" />
            </Link>
            <a
              href="#how-it-works"
              className="inline-flex h-12 items-center justify-center gap-2 rounded-md border border-line bg-card px-5 text-sm font-medium text-foreground hover:bg-background"
            >
              See How It Works
            </a>
          </div>
          <ul className="mt-8 grid gap-2 sm:grid-cols-3">
            {trustItems.map((item) => {
              const Icon = item.icon;
              return (
                <li
                  key={item.label}
                  className="flex items-center gap-2 text-xs text-muted"
                >
                  <Icon className="h-4 w-4 text-paid" aria-hidden="true" />
                  {item.label}
                </li>
              );
            })}
          </ul>
        </div>

        <div className="space-y-4 landing-rise">
          <div className="rounded-xl border border-line bg-card p-4 shadow-sm">
            <div className="flex items-center justify-between gap-2 border-b border-line pb-3">
              <div>
                <p className="text-sm font-semibold text-foreground">
                  KDG 412M
                </p>
                <p className="text-xs text-muted">Ruiru / Kamakis</p>
              </div>
              <span className="rounded-full border border-line bg-background px-2.5 py-0.5 text-[11px] font-medium text-muted">
                14 children
              </span>
            </div>
            <div className="mt-3 rounded-md bg-background px-3 py-2.5">
              <p className="text-[11px] text-muted">Collected this month</p>
              <p className="text-xl font-semibold tabular-nums text-foreground">
                {formatKes(84500)}
              </p>
            </div>
            <ul className="mt-3 space-y-2">
              {previewRows.map((row) => (
                <li
                  key={row.name}
                  className="flex items-center justify-between gap-2 rounded-md border border-line px-3 py-2"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-medium text-foreground">
                      {row.name}
                    </p>
                    <p className="truncate text-[11px] text-muted">
                      {row.route}
                    </p>
                  </div>
                  <span
                    className={cn(
                      "shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-semibold tracking-wide",
                      statusStyles[row.status],
                    )}
                  >
                    {row.status}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-xl border border-line bg-card p-4">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-md bg-paid/10 text-paid">
                <MessageSquareText className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-foreground">
                  Parent SMS preview
                </p>
                <p className="text-[11px] text-muted">
                  Sent automatically by the platform
                </p>
              </div>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setSmsTab("receipt")}
                aria-pressed={smsTab === "receipt"}
                className={cn(
                  "flex h-12 items-center justify-center gap-1.5 rounded-md border text-xs font-medium transition-colors",
                  smsTab === "receipt"
                    ? "border-paid bg-paid/5 text-paid"
                    : "border-line text-muted hover:text-foreground",
                )}
              >
                <ReceiptText className="h-3.5 w-3.5" />
                Receipt
              </button>
              <button
                type="button"
                onClick={() => setSmsTab("overdue")}
                aria-pressed={smsTab === "overdue"}
                className={cn(
                  "flex h-12 items-center justify-center gap-1.5 rounded-md border text-xs font-medium transition-colors",
                  smsTab === "overdue"
                    ? "border-due bg-due/5 text-due"
                    : "border-line text-muted hover:text-foreground",
                )}
              >
                <Clock className="h-3.5 w-3.5" />
                Overdue
              </button>
            </div>
            <div
              key={smsTab}
              className="landing-rise mt-3 rounded-lg rounded-tl-sm border border-line bg-background px-3 py-2.5 text-xs leading-5 text-foreground"
            >
              {smsPreview[smsTab].message}
            </div>
            <p className="mt-2 flex items-center gap-1.5 text-[11px] text-muted">
              <CheckCircle2 className="h-3.5 w-3.5 text-paid" />
              Logged automatically for every send
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
