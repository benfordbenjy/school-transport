import type { ReactNode } from "react";
import { redirect } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { requirePlatformAdmin } from "@/lib/admin-auth";
import { SignOutButton } from "@/components/layout/sign-out-button";
import {
  AdminBottomNav,
  AdminDesktopNav,
} from "@/components/admin/admin-nav";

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
    redirect("/dashboard");
  }

  return (
    <div className="min-h-full overflow-x-clip bg-background">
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
            <AdminDesktopNav />
            {adminEmail ? (
              <span className="hidden rounded-full border border-line bg-background px-2.5 py-1 text-[11px] font-medium text-muted sm:inline">
                {adminEmail}
              </span>
            ) : null}
            <SignOutButton redirectTo="/admin/login" className="h-9" />
          </div>
        </div>
      </header>
      <main className="mx-auto w-full max-w-6xl px-4 pt-6 pb-24 md:px-8 md:py-6">
        {children}
      </main>
      <AdminBottomNav />
    </div>
  );
}
