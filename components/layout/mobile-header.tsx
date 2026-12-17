"use client";

import { Bus } from "lucide-react";
import { SITE_NAME } from "@/lib/site";
import { useOperator } from "@/components/providers/operator-provider";
import { SignOutButton } from "./sign-out-button";

export function MobileHeader() {
  const { operator } = useOperator();

  return (
    <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-line bg-background px-4 py-3 md:hidden">
      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-paid text-white">
        <Bus className="h-4 w-4" aria-hidden="true" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-semibold text-foreground">
          {operator?.business_name ?? "Your shuttle"}
        </p>
        <p className="text-[11px] font-extrabold tracking-tight text-foreground">
          {SITE_NAME}
        </p>
      </div>
      <SignOutButton className="h-12 shrink-0" />
    </header>
  );
}
