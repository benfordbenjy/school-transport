"use client";

import { useMemo, useState } from "react";
import { Pencil, Plus, Search, Send, Wallet, X } from "lucide-react";
import type { ChildRecord, PaymentStatus } from "@/types";
import { childrenSeed, routes } from "@/lib/dummy-data";
import { formatKes } from "@/lib/format";
import { cn, initials } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input, Select } from "@/components/ui/field";
import { PaymentStatusBadge } from "@/components/ui/payment-status-badge";
import { PageHeader } from "@/components/layout/page-header";
import { ChildModal } from "./child-modal";
import { PaymentModal } from "./payment-modal";

type StatusFilter = "all" | "overdue" | "partial" | "cleared";

const statusFilters: Array<{ value: StatusFilter; label: string }> = [
  { value: "all", label: "All" },
  { value: "overdue", label: "Overdue" },
  { value: "partial", label: "Partial" },
  { value: "cleared", label: "Cleared" },
];

function matchesStatus(status: PaymentStatus, filter: StatusFilter): boolean {
  if (filter === "all") return true;
  if (filter === "cleared") return status === "paid";
  if (filter === "overdue") return status === "overdue";
  return status === "partial" || status === "due_soon" || status === "pending";
}

export function ChildrenView() {
  const [children, setChildren] = useState<ChildRecord[]>(childrenSeed);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("all");
  const [routeFilter, setRouteFilter] = useState("all");
  const [childModal, setChildModal] = useState<{
    open: boolean;
    child: ChildRecord | null;
  }>({ open: false, child: null });
  const [paymentChild, setPaymentChild] = useState<ChildRecord | null>(null);
  const [queued, setQueued] = useState<string[]>([]);
  const [notice, setNotice] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const term = query.trim().toLowerCase();
    return children.filter((child) => {
      const haystack = [
        child.fullName,
        child.parent.fullName,
        child.parent.phone,
        child.schoolName,
        child.routeName ?? "",
      ]
        .join(" ")
        .toLowerCase();
      const matchesQuery = term.length === 0 || haystack.includes(term);
      const matchesRoute =
        routeFilter === "all" || child.routeId === routeFilter;
      return (
        matchesQuery &&
        matchesRoute &&
        matchesStatus(child.paymentStatus, statusFilter)
      );
    });
  }, [children, query, routeFilter, statusFilter]);

  function handleSaveChild(record: ChildRecord) {
    setChildren((previous) =>
      previous.some((child) => child.id === record.id)
        ? previous.map((child) => (child.id === record.id ? record : child))
        : [record, ...previous],
    );
    setChildModal({ open: false, child: null });
    setNotice(`${record.fullName} saved.`);
  }

  function handleSavePayment(childId: string, amountKes: number) {
    setChildren((previous) =>
      previous.map((child) => {
        if (child.id !== childId) return child;
        const balanceKes = Math.max(0, child.balanceKes - amountKes);
        return {
          ...child,
          balanceKes,
          paymentStatus: balanceKes === 0 ? "paid" : "partial",
        };
      }),
    );
    setPaymentChild(null);
    setNotice(`Payment of ${formatKes(amountKes)} recorded.`);
  }

  function handleReminder(child: ChildRecord) {
    setQueued((previous) =>
      previous.includes(child.id) ? previous : [...previous, child.id],
    );
    setNotice(`SMS reminder queued for ${child.parent.fullName}.`);
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Children"
        description="Registered children, their parents and fee status."
        actions={
          <Button onClick={() => setChildModal({ open: true, child: null })}>
            <Plus className="h-4 w-4" />
            Register child
          </Button>
        }
      />

      {notice ? (
        <div className="flex items-center justify-between gap-3 rounded-md border border-paid/20 bg-paid/5 px-3 py-2 text-sm text-paid">
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            aria-label="Dismiss"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md hover:bg-paid/10"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      ) : null}

      <div className="space-y-3">
        <div className="relative">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-muted"
            aria-hidden="true"
          />
          <Input
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search child, parent, phone or school"
            className="pl-9"
            aria-label="Search children"
          />
        </div>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex gap-1.5 overflow-x-auto pb-1">
            {statusFilters.map((filter) => (
              <button
                key={filter.value}
                type="button"
                onClick={() => setStatusFilter(filter.value)}
                aria-pressed={statusFilter === filter.value}
                className={cn(
                  "h-10 shrink-0 rounded-full border px-3.5 text-xs font-medium transition-colors",
                  statusFilter === filter.value
                    ? "border-paid bg-paid text-white"
                    : "border-line bg-card text-muted hover:text-foreground",
                )}
              >
                {filter.label}
              </button>
            ))}
          </div>
          <Select
            value={routeFilter}
            onChange={(event) => setRouteFilter(event.target.value)}
            aria-label="Filter by route"
            className="sm:w-56"
          >
            <option value="all">All routes & vans</option>
            {routes.map((route) => (
              <option key={route.id} value={route.id}>
                {route.name}
              </option>
            ))}
          </Select>
        </div>
      </div>

      <section className="overflow-hidden rounded-lg border border-line bg-card">
        <div className="hidden overflow-x-auto md:block">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-line text-xs tracking-wide text-muted uppercase">
              <tr>
                <th scope="col" className="px-4 py-3 font-medium">
                  Child
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  Parent
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  Route / van
                </th>
                <th scope="col" className="px-4 py-3 font-medium">
                  Status
                </th>
                <th scope="col" className="px-4 py-3 text-right font-medium">
                  Balance
                </th>
                <th scope="col" className="px-4 py-3 text-right font-medium">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {filtered.map((child) => {
                const isQueued = queued.includes(child.id);
                const unpaid = child.paymentStatus !== "paid";
                return (
                  <tr key={child.id} className="hover:bg-background/60">
                    <td className="px-4 py-3">
                      <p className="font-medium text-foreground">
                        {child.fullName}
                      </p>
                      <p className="text-xs text-muted">
                        {child.schoolName} · {child.grade}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-foreground">{child.parent.fullName}</p>
                      <p className="text-xs text-muted">{child.parent.phone}</p>
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-foreground">
                        {child.routeName ?? "Unassigned"}
                      </p>
                      <p className="text-xs text-muted">
                        {child.vanRegistration ?? "No van"}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <PaymentStatusBadge status={child.paymentStatus} />
                    </td>
                    <td className="px-4 py-3 text-right font-medium tabular-nums text-foreground">
                      {formatKes(child.balanceKes)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        {unpaid ? (
                          <Button
                            size="sm"
                            variant={isQueued ? "secondary" : "primary"}
                            onClick={() => handleReminder(child)}
                            disabled={isQueued}
                          >
                            <Send className="h-3.5 w-3.5" />
                            {isQueued ? "Queued" : "Remind"}
                          </Button>
                        ) : null}
                        {unpaid ? (
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => setPaymentChild(child)}
                          >
                            <Wallet className="h-3.5 w-3.5" />
                            Pay
                          </Button>
                        ) : null}
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() =>
                            setChildModal({ open: true, child })
                          }
                          aria-label={`Edit ${child.fullName}`}
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="divide-y divide-line md:hidden">
          {filtered.map((child) => {
            const isQueued = queued.includes(child.id);
            const unpaid = child.paymentStatus !== "paid";
            return (
              <article key={child.id} className="p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-start gap-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-background text-xs font-semibold text-muted">
                      {initials(child.fullName)}
                    </span>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-foreground">
                        {child.fullName}
                      </p>
                      <p className="text-xs text-muted">
                        {child.schoolName} · {child.grade}
                      </p>
                      <p className="mt-1 text-xs text-muted">
                        {child.parent.fullName} · {child.parent.phone}
                      </p>
                    </div>
                  </div>
                  <PaymentStatusBadge status={child.paymentStatus} />
                </div>
                <div className="mt-3 flex items-center justify-between rounded-md bg-background px-3 py-2">
                  <div>
                    <p className="text-[11px] text-muted">Balance</p>
                    <p className="text-sm font-semibold tabular-nums text-foreground">
                      {formatKes(child.balanceKes)}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-[11px] text-muted">Route</p>
                    <p className="text-xs font-medium text-foreground">
                      {child.routeName ?? "Unassigned"}
                    </p>
                  </div>
                </div>
                <div className="mt-3 flex items-center gap-2">
                  {unpaid ? (
                    <Button
                      size="sm"
                      className="flex-1"
                      variant={isQueued ? "secondary" : "primary"}
                      onClick={() => handleReminder(child)}
                      disabled={isQueued}
                    >
                      <Send className="h-3.5 w-3.5" />
                      {isQueued ? "Queued" : "Remind"}
                    </Button>
                  ) : null}
                  {unpaid ? (
                    <Button
                      size="sm"
                      variant="secondary"
                      className="flex-1"
                      onClick={() => setPaymentChild(child)}
                    >
                      <Wallet className="h-3.5 w-3.5" />
                      Pay
                    </Button>
                  ) : null}
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => setChildModal({ open: true, child })}
                    aria-label={`Edit ${child.fullName}`}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                  </Button>
                </div>
              </article>
            );
          })}
        </div>

        {filtered.length === 0 ? (
          <div className="px-4 py-12 text-center">
            <p className="text-sm font-medium text-foreground">
              No children match these filters
            </p>
            <p className="mt-1 text-xs text-muted">
              Try a different search, status or route.
            </p>
          </div>
        ) : null}
      </section>

      <p className="text-xs text-muted">
        Showing {filtered.length} of {children.length} children.
      </p>

      {childModal.open ? (
        <ChildModal
          key={childModal.child?.id ?? "new"}
          child={childModal.child}
          onClose={() => setChildModal({ open: false, child: null })}
          onSave={handleSaveChild}
        />
      ) : null}
      {paymentChild ? (
        <PaymentModal
          key={paymentChild.id}
          child={paymentChild}
          onClose={() => setPaymentChild(null)}
          onSave={handleSavePayment}
        />
      ) : null}
    </div>
  );
}
