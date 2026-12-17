import {
  Check,
  ClipboardCheck,
  Users,
  type LucideIcon,
} from "lucide-react";

interface FeatureCard {
  title: string;
  description: string;
  icon: LucideIcon;
  points: string[];
}

const features: FeatureCard[] = [
  {
    title: "Operator-only workspace",
    description:
      "Run your shuttle office without parent accounts, portals or passwords to manage.",
    icon: Users,
    points: [
      "Register routes, vans and children",
      "Link siblings under one parent contact",
      "Bulk import existing lists from CSV",
      "Each operator works in an isolated workspace",
    ],
  },
  {
    title: "Morning pickup checklist",
    description:
      "Give drivers and matrons a clean boarding view for each route.",
    icon: ClipboardCheck,
    points: [
      "Clear CLEARED, PARTIAL and OVERDUE badges",
      "One-tap picked-up tracking per child",
      "4-digit staff PIN instead of the owner password",
      "Never shows total operator revenue",
    ],
  },
];

export function FeaturesSection() {
  return (
    <section
      id="features"
      className="mx-auto w-full max-w-6xl scroll-mt-20 px-4 py-10 md:px-8 md:py-14"
    >
      <div className="max-w-2xl">
        <p className="text-xs font-medium tracking-wide text-paid uppercase">
          Features
        </p>
        <h2 className="mt-1 text-2xl font-semibold tracking-tight text-foreground md:text-3xl">
          Everything the platform does
        </h2>
        <p className="mt-2 text-sm leading-6 text-muted">
          Built for Kenyan shuttle and school van owners - no parent logins,
          no spreadsheets, no separate SMS provider to configure.
        </p>
      </div>

      <div className="mt-6 grid gap-4 md:grid-cols-2">
        {features.map((feature) => {
          const Icon = feature.icon;
          return (
            <article
              key={feature.title}
              className="rounded-xl border border-line bg-card p-5"
            >
              <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-paid/10 text-paid">
                <Icon className="h-5 w-5" aria-hidden="true" />
              </span>
              <h3 className="mt-3 text-base font-semibold text-foreground">
                {feature.title}
              </h3>
              <p className="mt-1 text-sm leading-6 text-muted">
                {feature.description}
              </p>
              <ul className="mt-3 space-y-1.5">
                {feature.points.map((point) => (
                  <li
                    key={point}
                    className="flex items-start gap-2 text-sm text-muted"
                  >
                    <Check
                      className="mt-0.5 h-4 w-4 shrink-0 text-paid"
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
    </section>
  );
}
