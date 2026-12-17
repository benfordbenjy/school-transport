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
import { SITE_NAME } from "@/lib/site";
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
  CLEARED: "border-[#10b98133] bg-[#10b9811a] text-[#059669]",
  PARTIAL: "border-[#f59e0b33] bg-[#f59e0b1a] text-[#b45309]",
  OVERDUE: "border-[#f43f5e33] bg-[#f43f5e1a] text-[#e11d48]",
};

const smsPreview = {
  receipt: {
    message:
      "Payment received: KES 1,500 for Zawadi Kamau. M-Pesa receipt QGH4X7T2. Balance KES 0. Asante, Baraka Shuttle.",
  },
  overdue: {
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
    <section className="landing-hero relative overflow-hidden px-4 pt-12 pb-14 md:px-8 md:pt-20 md:pb-20">
      <div className="mx-auto grid w-full max-w-6xl gap-10 lg:grid-cols-[1.1fr_1fr] lg:items-center">
        <div className="landing-rise">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-1 text-xs font-medium text-[#93c5fd]">
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="font-extrabold tracking-tight text-white">
              {SITE_NAME}
            </span>
            · Operator-only
          </span>
          <h1 className="mt-5 text-3xl font-extrabold tracking-tight text-white md:text-5xl md:leading-[1.08]">
            Stop chasing parents for school transport fees.
          </h1>
          <p className="mt-4 max-w-xl text-sm leading-6 text-[#94a3b8] md:text-base md:leading-7">
            The workspace for Kenyan shuttle and school van owners: register
            children and routes, collect through your M-Pesa Paybill or Till,
            and let automatic SMS receipts and reminders do the follow-up.
            Parents never log in - they pay and read the SMS.
          </p>
          <div className="mt-6 flex flex-col gap-2 sm:flex-row">
            <Link
              href="/signup"
              className="landing-btn-primary inline-flex h-12 items-center justify-center gap-2 rounded-lg px-5 text-sm font-semibold"
            >
              Start 14-Day Free Trial
              <ArrowRight className="h-4 w-4" />
            </Link>
            <a
              href="#how-it-works"
              className="landing-btn-outline-light inline-flex h-12 items-center justify-center gap-2 rounded-lg px-5 text-sm font-semibold"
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
                  className="flex items-center gap-2 text-xs text-[#94a3b8]"
                >
                  <Icon className="h-4 w-4 text-[#22d3ee]" aria-hidden="true" />
                  {item.label}
                </li>
              );
            })}
          </ul>
        </div>

        <div className="landing-rise space-y-4">
          <div className="landing-card rounded-2xl p-4">
            <div className="flex items-center justify-between gap-2 border-b border-[rgba(15,23,42,0.07)] pb-3">
              <div>
                <p className="text-sm font-bold text-[#0a1020]">KDG 412M</p>
                <p className="text-xs text-[#5a6478]">Ruiru / Kamakis</p>
              </div>
              <span className="rounded-full border border-[rgba(15,23,42,0.07)] bg-[#f4f7fc] px-2.5 py-0.5 text-[11px] font-medium text-[#5a6478]">
                14 children
              </span>
            </div>
            <div className="mt-3 rounded-lg bg-[#f4f7fc] px-3 py-2.5">
              <p className="text-[11px] text-[#5a6478]">Collected this month</p>
              <p className="text-xl font-bold tabular-nums text-[#0a1020]">
                {formatKes(84500)}
              </p>
            </div>
            <ul className="mt-3 space-y-2">
              {previewRows.map((row) => (
                <li
                  key={row.name}
                  className="flex items-center justify-between gap-2 rounded-lg border border-[rgba(15,23,42,0.07)] px-3 py-2"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-[#0a1020]">
                      {row.name}
                    </p>
                    <p className="truncate text-[11px] text-[#5a6478]">
                      {row.route}
                    </p>
                  </div>
                  <span
                    className={cn(
                      "shrink-0 rounded-full border px-2 py-0.5 text-[10px] font-bold tracking-wide",
                      statusStyles[row.status],
                    )}
                  >
                    {row.status}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <div className="landing-card rounded-2xl p-4">
            <div className="flex items-center gap-2">
              <span className="landing-icon-tile flex h-8 w-8 items-center justify-center rounded-md">
                <MessageSquareText className="h-4 w-4" aria-hidden="true" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold text-[#0a1020]">
                  Parent SMS preview
                </p>
                <p className="text-[11px] text-[#5a6478]">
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
                  "flex h-12 items-center justify-center gap-1.5 rounded-md border text-xs font-semibold transition-colors",
                  smsTab === "receipt"
                    ? "border-[#10b981] bg-[#10b9811a] text-[#059669]"
                    : "border-[rgba(15,23,42,0.07)] text-[#5a6478] hover:text-[#0a1020]",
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
                  "flex h-12 items-center justify-center gap-1.5 rounded-md border text-xs font-semibold transition-colors",
                  smsTab === "overdue"
                    ? "border-[#f59e0b] bg-[#f59e0b1a] text-[#b45309]"
                    : "border-[rgba(15,23,42,0.07)] text-[#5a6478] hover:text-[#0a1020]",
                )}
              >
                <Clock className="h-3.5 w-3.5" />
                Overdue
              </button>
            </div>
            <div
              key={smsTab}
              className="landing-rise mt-3 rounded-xl rounded-tl-sm border border-[rgba(15,23,42,0.07)] bg-[#f4f7fc] px-3 py-2.5 text-xs leading-5 text-[#0a1020]"
            >
              {smsPreview[smsTab].message}
            </div>
            <p className="mt-2 flex items-center gap-1.5 text-[11px] text-[#5a6478]">
              <CheckCircle2 className="h-3.5 w-3.5 text-[#10b981]" />
              Logged automatically for every send
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
