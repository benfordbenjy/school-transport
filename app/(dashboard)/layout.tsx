import type { ReactNode } from "react";
import { BottomNav } from "@/components/layout/bottom-nav";
import { MobileHeader } from "@/components/layout/mobile-header";
import { Sidebar } from "@/components/layout/sidebar";
import { SubscriptionBanner } from "@/components/layout/subscription-banner";
import { OperatorProvider } from "@/components/providers/operator-provider";
import { RealtimeWatcher } from "@/components/providers/realtime-watcher";

export default function DashboardLayout({
  children,
}: {
  children: ReactNode;
}) {
  return (
    <OperatorProvider>
      <RealtimeWatcher />
      <div className="min-h-full flex-1 overflow-x-clip">
        <Sidebar />
        <div className="flex min-h-full flex-col md:pl-64">
          <MobileHeader />
          <SubscriptionBanner />
          <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-5 pb-28 md:px-8 md:pt-8 md:pb-12">
            {children}
          </main>
        </div>
        <BottomNav />
      </div>
    </OperatorProvider>
  );
}
