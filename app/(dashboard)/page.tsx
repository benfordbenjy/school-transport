import Link from "next/link";
import {
  ArrowUpRight,
  CalendarDays,
  CircleDollarSign,
  Clock,
  MessageSquareText,
  Plus,
  Wallet,
} from "lucide-react";
import { FollowUpList } from "@/components/dashboard/follow-up-list";
import { KpiCard } from "@/components/dashboard/kpi-card";
import { PageHeader } from "@/components/layout/page-header";
import { Badge } from "@/components/ui/badge";
import {
  childrenSeed,
  followUps,
  hashbackSettings,
  monthlyTotals,
  routes,
  termlyTotals,
} from "@/lib/dummy-data";

export default function HomePage() {
  const overdueChildren = childrenSeed.filter(
    (child) => child.paymentStatus === "overdue",
  ).length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Habari, Peter"
        description="Here's where things stand across your routes today."
        actions={
          <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-card px-3 py-1 text-xs font-medium text-muted">
            <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
            December 2026
          </span>
        }
      />

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-foreground">This month</h2>
          <span className="text-xs text-muted">December</span>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <KpiCard
            label="Expected"
            amountKes={monthlyTotals.expectedKes}
            hint={`${childrenSeed.length} children across ${routes.length} routes`}
            icon={Wallet}
            tone="neutral"
          />
          <KpiCard
            label="Collected"
            amountKes={monthlyTotals.collectedKes}
            hint="M-Pesa, cash and bank"
            icon={CircleDollarSign}
            tone="paid"
          />
          <KpiCard
            label="Overdue"
            amountKes={monthlyTotals.overdueKes}
            hint={`${overdueChildren} children need follow-up`}
            icon={Clock}
            tone="overdue"
          />
        </div>
      </section>

      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-foreground">This term</h2>
          <span className="text-xs text-muted">3 months</span>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <KpiCard
            label="Expected"
            amountKes={termlyTotals.expectedKes}
            hint="Term fees for all children"
            icon={Wallet}
            tone="neutral"
          />
          <KpiCard
            label="Collected"
            amountKes={termlyTotals.collectedKes}
            hint="Cleared and partial payments"
            icon={CircleDollarSign}
            tone="paid"
          />
          <KpiCard
            label="Overdue"
            amountKes={termlyTotals.overdueKes}
            hint="Carried over from last term"
            icon={Clock}
            tone="overdue"
          />
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-3">
        <section className="rounded-lg border border-line bg-card lg:col-span-2">
          <div className="flex items-center justify-between border-b border-line px-4 py-4 md:px-5">
            <div>
              <h2 className="text-sm font-semibold text-foreground">
                Needs follow-up today
              </h2>
              <p className="mt-0.5 text-xs text-muted">
                Unpaid balances across your routes
              </p>
            </div>
            <Link
              href="/children"
              className="text-xs font-medium text-paid hover:underline"
            >
              View all
            </Link>
          </div>
          <FollowUpList items={followUps} />
        </section>

        <div className="space-y-4">
          <section className="rounded-lg border border-line bg-card p-4">
            <h2 className="text-sm font-semibold text-foreground">
              Quick actions
            </h2>
            <div className="mt-3 space-y-2">
              <Link
                href="/children"
                className="flex min-h-12 items-center gap-3 rounded-md border border-line px-3 text-sm font-medium text-foreground hover:bg-background"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-md bg-paid/10 text-paid">
                  <Plus className="h-4 w-4" aria-hidden="true" />
                </span>
                Register a child
                <ArrowUpRight className="ml-auto h-4 w-4 text-muted" />
              </Link>
              <Link
                href="/children"
                className="flex min-h-12 items-center gap-3 rounded-md border border-line px-3 text-sm font-medium text-foreground hover:bg-background"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-md bg-due/10 text-due">
                  <CircleDollarSign className="h-4 w-4" aria-hidden="true" />
                </span>
                Record a payment
                <ArrowUpRight className="ml-auto h-4 w-4 text-muted" />
              </Link>
              <Link
                href="/sms-logs"
                className="flex min-h-12 items-center gap-3 rounded-md border border-line px-3 text-sm font-medium text-foreground hover:bg-background"
              >
                <span className="flex h-8 w-8 items-center justify-center rounded-md bg-sky-50 text-sky-700">
                  <MessageSquareText className="h-4 w-4" aria-hidden="true" />
                </span>
                View SMS logs
                <ArrowUpRight className="ml-auto h-4 w-4 text-muted" />
              </Link>
            </div>
          </section>

          <section className="rounded-lg border border-line bg-card p-4">
            <div className="flex items-center justify-between gap-3">
              <h2 className="text-sm font-semibold text-foreground">
                HashBack SMS
              </h2>
              <Badge tone="paid">
                {hashbackSettings.creditBalance.toLocaleString("en-KE")} credits
              </Badge>
            </div>
            <p className="mt-2 text-xs text-muted">
              Sender ID {hashbackSettings.senderId} · sandbox mode
            </p>
            <Link
              href="/settings"
              className="mt-3 inline-flex text-xs font-medium text-paid hover:underline"
            >
              Manage SMS settings
            </Link>
          </section>
        </div>
      </div>
    </div>
  );
}
