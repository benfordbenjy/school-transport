import type { ReactNode } from "react";
import { BottomNav } from "@/components/layout/bottom-nav";
import { DesktopHeader } from "@/components/layout/desktop-header";
import { MobileHeader } from "@/components/layout/mobile-header";
import { Sidebar } from "@/components/layout/sidebar";
import { OperatorProvider } from "@/components/providers/operator-provider";

export default function DashboardLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <OperatorProvider>
      <div className="min-h-full flex-1">
        <Sidebar />
        <div className="flex min-h-full flex-col md:pl-64">
          <MobileHeader />
          <DesktopHeader />
          <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-5 pb-28 md:px-8 md:pt-8 md:pb-12">
            {children}
          </main>
        </div>
        <BottomNav />
      </div>
    </OperatorProvider>
  );
}
