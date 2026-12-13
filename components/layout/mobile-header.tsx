import { Bus } from "lucide-react";
import { hashbackSettings, operator } from "@/lib/dummy-data";

export function MobileHeader() {
  return (
    <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-line bg-background px-4 py-3 md:hidden">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-paid text-white">
        <Bus className="h-4 w-4" aria-hidden="true" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-foreground">
          {operator.businessName}
        </p>
        <p className="text-[11px] text-muted">Operator workspace</p>
      </div>
      <span className="rounded-full border border-line bg-card px-2 py-1 text-[11px] font-medium text-muted">
        {hashbackSettings.creditBalance.toLocaleString("en-KE")} SMS
      </span>
    </header>
  );
}
