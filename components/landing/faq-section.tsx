"use client";

import { useState } from "react";
import { ChevronDown } from "lucide-react";
import { SITE_WHATSAPP_DISPLAY, SITE_WHATSAPP_URL } from "@/lib/site";
import { WhatsAppIcon } from "@/components/icons/whatsapp-icon";
import { cn } from "@/lib/utils";

const faqs = [
  {
    question: "Do parents need an account or an app?",
    answer:
      "No. Parents are contact records registered by the operator - there is no parent login, portal or app. They pay through M-Pesa and read the SMS receipts and reminders sent to their phone.",
  },
  {
    question: "Do I need a separate SMS API key?",
    answer:
      "No. Automated SMS is part of the platform and your subscription - you do not configure or pay a separate SMS provider. Each plan includes a monthly SMS quota.",
  },
  {
    question: "Can I use my existing Paybill or Till number?",
    answer:
      "Yes. Register your Paybill (with child-code or parent-phone account rules) or Buy Goods Till in Settings, and parents keep paying exactly the way they already do.",
  },
  {
    question: "How does Termly billing work around school holidays?",
    answer:
      "Termly covers a full school term - 100 days by default - so pricing follows the term instead of the calendar month. You can switch between Monthly (30 days) and Termly on the plans page.",
  },
  {
    question: "Can a matron or driver see my total revenue?",
    answer:
      "No. The morning pickup checklist shows only each child's fee status (CLEARED, PARTIAL, OVERDUE) and is opened with a 4-digit staff PIN - never your owner password or your revenue totals.",
  },
  {
    question: "Will I see other operators' data?",
    answer:
      "No. Every operator works in an isolated workspace enforced by database row-level security - your children, parents, payments and messages are only ever visible to your account.",
  },
];

export function FaqSection() {
  const [open, setOpen] = useState<number | null>(0);

  return (
    <section
      id="faq"
      className="landing-section-alt mx-auto w-full max-w-6xl scroll-mt-20 px-4 py-10 md:px-8 md:py-14"
    >
      <div className="max-w-2xl">
        <p className="text-xs font-bold tracking-wide text-[#2563eb] uppercase">
          FAQ
        </p>
        <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-[#0a1020] md:text-3xl">
          Practical questions from shuttle owners
        </h2>
      </div>

      <div className="landing-card mt-6 divide-y divide-[rgba(15,23,42,0.07)] rounded-2xl">
        {faqs.map((faq, index) => {
          const isOpen = open === index;
          return (
            <div key={faq.question}>
              <button
                type="button"
                onClick={() => setOpen(isOpen ? null : index)}
                aria-expanded={isOpen}
                className="flex min-h-12 w-full items-center justify-between gap-3 px-4 py-3 text-left text-sm font-bold text-[#0a1020]"
              >
                {faq.question}
                <ChevronDown
                  className={cn(
                    "h-4 w-4 shrink-0 text-[#5a6478] transition-transform",
                    isOpen && "rotate-180",
                  )}
                  aria-hidden="true"
                />
              </button>
              {isOpen ? (
                <p className="landing-rise px-4 pb-4 text-sm leading-6 text-[#5a6478]">
                  {faq.answer}
                </p>
              ) : null}
            </div>
          );
        })}
      </div>

      <p className="mt-4 flex flex-wrap items-center gap-1.5 text-xs text-[#5a6478]">
        <WhatsAppIcon className="h-3.5 w-3.5" />
        Still stuck? WhatsApp support on{" "}
        <a
          href={SITE_WHATSAPP_URL}
          target="_blank"
          rel="noopener noreferrer"
          className="font-semibold text-[#2563eb] hover:underline"
        >
          {SITE_WHATSAPP_DISPLAY}
        </a>
        .
      </p>
    </section>
  );
}
