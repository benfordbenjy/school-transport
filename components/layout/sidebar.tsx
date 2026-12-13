"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { Bus, LogOut } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { cn, initials } from "@/lib/utils";
import { useOperator } from "@/components/providers/operator-provider";
import { isActivePath, navItems } from "./nav-config";

export function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();
  const { operator } = useOperator();
  const businessName = operator?.business_name ?? "Your shuttle";
  const ownerName = operator?.owner_name || "Operator";
  const phone = operator?.phone ?? "";

  async function handleSignOut() {
    try {
      await createClient().auth.signOut();
    } catch (error) {
      console.error("Sign out failed", error);
    }
    router.replace("/login");
    router.refresh();
  }

  return (
    <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r border-line bg-card md:flex">
      <div className="flex items-center gap-3 px-5 py-5">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-paid text-white">
          <Bus className="h-5 w-5" aria-hidden="true" />
        </div>
        <div className="min-w-0">
          <p className="truncate text-sm font-semibold text-foreground">
            {businessName}
          </p>
          <p className="text-xs text-muted">School transport</p>
        </div>
      </div>

      <nav className="flex-1 space-y-1 px-3 py-2" aria-label="Main">
        {navItems.map((item) => {
          const active = isActivePath(pathname, item.href);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex min-h-11 items-center gap-3 rounded-md px-3 text-sm font-medium transition-colors",
                active
                  ? "bg-paid/10 text-paid"
                  : "text-muted hover:bg-background hover:text-foreground",
              )}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-line p-4">
        <div className="flex items-center gap-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-paid/10 text-xs font-semibold text-paid">
            {initials(ownerName)}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium text-foreground">
              {ownerName}
            </p>
            <p className="truncate text-xs text-muted">{phone}</p>
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            aria-label="Sign out"
            className="flex h-9 w-9 items-center justify-center rounded-md text-muted hover:bg-background hover:text-foreground"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </aside>
  );
}
