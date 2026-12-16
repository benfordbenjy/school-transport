import type { ReactNode } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { requirePlatformAdmin } from "@/lib/admin-auth";
import { SignOutButton } from "@/components/layout/sign-out-button";

export default async function AdminLayout({
  children,
}: {
  children: ReactNode;
}) {
  let adminEmail = "";
  try {
    const { adminRow } = await requirePlatformAdmin();
    adminEmail = adminRow.email;
  } catch {
    redirect("/");
  }

  return (
    <div className="min-h-full bg-background">
      <header className="border-b border-line bg-card">
        <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 md:px-8">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-lg bg-paid text-white">
              <ShieldCheck className="h-4 w-4" aria-hidden="true" />
            </span>
            <div>
              <p className="text-sm font-semibold text-foreground">
                Super Admin
              </p>
              <p className="text-xs text-muted">
                School Transport platform
              </p>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <nav className="flex items-center gap-1 text-xs font-medium">
              <Link
                href="/admin"
                className="rounded-md px-3 py-2 text-foreground hover:bg-background"
              >
                Overview
              </Link>
              <Link
                href="/admin/plans"
                className="rounded-md px-3 py-2 text-foreground hover:bg-background"
              >
                Plans
              </Link>
              <Link
                href="/admin/billing"
                className="rounded-md px-3 py-2 text-foreground hover:bg-background"
              >
                Billing
              </Link>
            </nav>
            {adminEmail ? (
              <span className="hidden rounded-full border border-line bg-background px-2.5 py-1 text-[11px] font-medium text-muted sm:inline">
                {adminEmail}
              </span>
            ) : null}
            <SignOutButton redirectTo="/admin/login" className="h-9" />
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl px-4 py-6 md:px-8">
        {children}
      </main>
    </div>
  );
}
