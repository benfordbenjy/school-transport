import {
  Check,
  MessageSquareText,
  Smartphone,
  type LucideIcon,
} from "lucide-react";

interface AutomationCard {
  title: string;
  description: string;
  icon: LucideIcon;
  points: string[];
}

const automation: AutomationCard[] = [
  {
    title: "M-Pesa Paybill & Till",
    description:
      "Connect the number you already use and let payments reconcile themselves.",
    icon: Smartphone,
    points: [
      "Paybill with child-code or parent-phone account rules",
      "Buy Goods Till numbers supported",
      "Auto-match by child code first, then parent phone",
      "Partial installments and overpayment carry-forward",
      "Unallocated queue for anything that does not match",
    ],
  },
  {
    title: "Automated SMS",
    description:
      "Every payment gets a receipt; every overdue balance gets a nudge.",
    icon: MessageSquareText,
    points: [
      "Receipt SMS on every confirmed payment",
      "Editable templates with parent, child, amount and due-date placeholders",
      "One-tap manual reminder from any child record",
      "Monthly SMS quota included per plan",
    ],
  },
];

const triggers = [
  "5 days before",
  "On due date",
  "3 days overdue",
  "7 days overdue",
];

export function AutomationSection() {
  return (
    <section
      id="automation"
      className="landing-section-alt mx-auto w-full max-w-6xl scroll-mt-20 px-4 py-10 md:px-8 md:py-14"
    >
      <div className="max-w-2xl">
        <p className="text-xs font-bold tracking-wide text-[#2563eb] uppercase">
          M-Pesa & SMS
        </p>
        <h2 className="mt-1 text-2xl font-extrabold tracking-tight text-[#0a1020] md:text-3xl">
          Payments in, messages out
        </h2>
        <p className="mt-2 text-sm leading-6 text-[#5a6478]">
          Parents pay the way they already do. The platform matches the money
          to the child and tells the parent it arrived.
        </p>
      </div>

      <div className="mt-6 grid gap-4 md:grid-cols-2">
        {automation.map((card) => {
          const Icon = card.icon;
          return (
            <article key={card.title} className="landing-card rounded-2xl p-5">
              <span className="landing-icon-tile flex h-10 w-10 items-center justify-center rounded-lg">
                <Icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <h3 className="mt-3 text-base font-extrabold tracking-tight text-[#0a1020]">
                {card.title}
              </h3>
              <p className="mt-1 text-sm leading-6 text-[#5a6478]">
                {card.description}
              </p>
              <ul className="mt-3 space-y-1.5">
                {card.points.map((point) => (
                  <li
                    key={point}
                    className="flex items-start gap-2 text-sm text-[#5a6478]"
                  >
                    <Check
                      className="mt-0.5 h-4 w-4 shrink-0 text-[#10b981]"
                      aria-hidden="true"
                    />
                    {point}
                  </li>
                ))}
              </ul>
            </article>
          );
        })}
      </div>

      <div className="landing-card mt-4 flex flex-wrap items-center gap-2 rounded-2xl px-4 py-3">
        <p className="text-xs font-semibold text-[#5a6478]">
          Reminder triggers:
        </p>
        {triggers.map((trigger) => (
          <span
            key={trigger}
            className="rounded-full border border-[rgba(15,23,42,0.07)] bg-white px-2.5 py-0.5 text-[11px] font-medium text-[#0a1020]"
          >
            {trigger}
          </span>
        ))}
      </div>
    </section>
  );
}
