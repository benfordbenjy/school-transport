import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

export function SectionCard({
  title,
  description,
  icon: Icon,
  children,
}: {
  title: string;
  description: string;
  icon: LucideIcon;
  children: ReactNode;
}) {
  return (
    <section className="rounded-lg border border-line bg-card">
      <div className="flex items-start gap-3 border-b border-line px-4 py-4 md:px-5">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-background text-muted">
          <Icon className="h-4 w-4" aria-hidden="true" />
        </span>
        <div>
          <h2 className="text-sm font-semibold text-foreground">{title}</h2>
          <p className="mt-0.5 text-xs text-muted">{description}</p>
        </div>
      </div>
      <div className="px-4 py-4 md:px-5">{children}</div>
    </section>
  );
}
