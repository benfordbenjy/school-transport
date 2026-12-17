import {
  CalendarClock,
  CheckCircle2,
  MessageCircle,
  NotebookPen,
  PhoneCall,
  Wallet,
} from "lucide-react";

const before = [
  { text: "Fee records scattered across a notebook", icon: NotebookPen },
  { text: "Weekend calls chasing unpaid balances", icon: PhoneCall },
  { text: "WhatsApp messages with no receipt trail", icon: MessageCircle },
];

const after = [
  { text: "M-Pesa payments reconciled automatically", icon: Wallet },
  {
    text: "Scheduled SMS nudges before and after due dates",
    icon: CalendarClock,
  },
  { text: "Clear boarding status on every route", icon: CheckCircle2 },
];

export function BeforeAfterSection() {
  return (
    <section className="mx-auto w-full max-w-6xl px-4 py-10 md:px-8 md:py-14">
      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-xl border border-line bg-card p-5">
          <p className="text-xs font-medium tracking-wide text-overdue uppercase">
            Before
          </p>
          <h2 className="mt-1 text-lg font-semibold text-foreground">
            Manual fee chasing
          </h2>
          <ul className="mt-3 space-y-2.5">
            {before.map((item) => {
              const Icon = item.icon;
              return (
                <li
                  key={item.text}
                  className="flex items-center gap-2 text-sm text-muted"
                >
                  <Icon
                    className="h-4 w-4 shrink-0 text-overdue"
                    aria-hidden="true"
                  />
                  {item.text}
                </li>
              );
            })}
          </ul>
        </div>

        <div className="rounded-xl border border-paid/30 bg-card p-5">
          <p className="text-xs font-medium tracking-wide text-paid uppercase">
            After
          </p>
          <h2 className="mt-1 text-lg font-semibold text-foreground">
            One calm workspace
          </h2>
          <ul className="mt-3 space-y-2.5">
            {after.map((item) => {
              const Icon = item.icon;
              return (
                <li
                  key={item.text}
                  className="flex items-center gap-2 text-sm text-muted"
                >
                  <Icon
                    className="h-4 w-4 shrink-0 text-paid"
                    aria-hidden="true"
                  />
                  {item.text}
                </li>
              );
            })}
          </ul>
        </div>
      </div>
    </section>
  );
}
