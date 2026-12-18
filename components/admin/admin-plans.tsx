"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Plus, Save } from "lucide-react";
import type { SubscriptionPlanRow } from "@/types/database";
import { formatKes } from "@/lib/format";
import { useAutoDismiss } from "@/lib/use-auto-dismiss";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { SkeletonBlock } from "@/components/ui/skeleton";
import { Field, Input, Select } from "@/components/ui/field";
import { TrialSettingsCard } from "./trial-settings-card";

const INTERVALS = ["monthly", "termly", "yearly"];

function PlanEditor({
  plan,
  onSaved,
}: {
  plan: SubscriptionPlanRow;
  onSaved: (message: string) => Promise<void>;
}) {
  const [draft, setDraft] = useState({
    name: plan.name,
    priceKes: String(plan.monthly_price_kes ?? 0),
    termlyPriceKes: String(plan.termly_price_kes ?? 0),
    termDurationDays: String(plan.term_duration_days ?? 100),
    billingInterval: plan.billing_interval,
    maxChildren: String(plan.max_children),
    maxRoutes: String(plan.max_routes),
    automatedSmsEnabled: plan.automated_sms_enabled,
    monthlySmsLimit: String(plan.monthly_sms_limit),
    isActive: plan.is_active,
    isDefault: plan.is_default,
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const response = await fetch("/api/admin/plans", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: plan.id,
          name: draft.name,
          priceKes: Number(draft.priceKes),
          billingInterval: draft.billingInterval,
          maxChildren: Number(draft.maxChildren),
          maxRoutes: Number(draft.maxRoutes),
          monthlySmsLimit: Number(draft.monthlySmsLimit),
          monthlyPriceKes: Number(draft.priceKes),
          termlyPriceKes: Number(draft.termlyPriceKes),
          termDurationDays: Number(draft.termDurationDays),
          automatedSmsEnabled: draft.automatedSmsEnabled,
          isActive: draft.isActive,
          isDefault: draft.isDefault,
        }),
      });
      const payload = (await response.json().catch(() => null)) as {
        error?: string;
      } | null;
      if (!response.ok) {
        throw new Error(
          payload?.error ?? `Request failed (${response.status}).`,
        );
      }
      await onSaved(`${draft.name} saved.`);
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Could not save the plan.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-lg border border-line bg-card"
    >
      <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-3">
        <div>
          <p className="text-sm font-semibold text-foreground">{plan.name}</p>
          <p className="text-xs text-muted">
            {formatKes(plan.monthly_price_kes ?? 0)} / month ·{" "}
            {formatKes(plan.termly_price_kes ?? 0)} /{" "}
            {plan.term_duration_days ?? 100}-day term
          </p>
        </div>
        <div className="flex items-center gap-1.5">
          {plan.is_default ? <Badge tone="due">Default</Badge> : null}
          <Badge tone={plan.is_active ? "paid" : "neutral"}>
            {plan.is_active ? "Active" : "Inactive"}
          </Badge>
        </div>
      </div>

      <div className="space-y-3 px-4 py-4">
        {error ? (
          <p className="rounded-md border border-overdue/20 bg-overdue/5 px-3 py-2 text-xs text-overdue">
            {error}
          </p>
        ) : null}
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Plan name" htmlFor={`plan-name-${plan.id}`}>
            <Input
              id={`plan-name-${plan.id}`}
              value={draft.name}
              onChange={(event) =>
                setDraft((previous) => ({
                  ...previous,
                  name: event.target.value,
                }))
              }
              required
            />
          </Field>
          <Field label="Monthly price (KES)" htmlFor={`plan-price-${plan.id}`}>
            <Input
              id={`plan-price-${plan.id}`}
              type="number"
              min={0}
              step={1}
              value={draft.priceKes}
              onChange={(event) =>
                setDraft((previous) => ({
                  ...previous,
                  priceKes: event.target.value,
                }))
              }
            />
          </Field>
          <Field
            label="Termly price (KES)"
            htmlFor={`plan-termly-${plan.id}`}
          >
            <Input
              id={`plan-termly-${plan.id}`}
              type="number"
              min={0}
              step={1}
              value={draft.termlyPriceKes}
              onChange={(event) =>
                setDraft((previous) => ({
                  ...previous,
                  termlyPriceKes: event.target.value,
                }))
              }
            />
          </Field>
          <Field
            label="Term duration (days)"
            htmlFor={`plan-termdays-${plan.id}`}
          >
            <Input
              id={`plan-termdays-${plan.id}`}
              type="number"
              min={1}
              step={1}
              value={draft.termDurationDays}
              onChange={(event) =>
                setDraft((previous) => ({
                  ...previous,
                  termDurationDays: event.target.value,
                }))
              }
            />
          </Field>
          <Field label="Billing interval" htmlFor={`plan-interval-${plan.id}`}>
            <Select
              id={`plan-interval-${plan.id}`}
              value={draft.billingInterval}
              onChange={(event) =>
                setDraft((previous) => ({
                  ...previous,
                  billingInterval: event.target.value,
                }))
              }
            >
              {INTERVALS.map((interval) => (
                <option key={interval} value={interval}>
                  {interval}
                </option>
              ))}
            </Select>
          </Field>
          <Field label="Max children" htmlFor={`plan-children-${plan.id}`}>
            <Input
              id={`plan-children-${plan.id}`}
              type="number"
              min={0}
              step={1}
              value={draft.maxChildren}
              onChange={(event) =>
                setDraft((previous) => ({
                  ...previous,
                  maxChildren: event.target.value,
                }))
              }
            />
          </Field>
          <Field label="Max routes" htmlFor={`plan-routes-${plan.id}`}>
            <Input
              id={`plan-routes-${plan.id}`}
              type="number"
              min={0}
              step={1}
              value={draft.maxRoutes}
              onChange={(event) =>
                setDraft((previous) => ({
                  ...previous,
                  maxRoutes: event.target.value,
                }))
              }
            />
          </Field>
          <Field
            label="Monthly SMS quota"
            htmlFor={`plan-sms-${plan.id}`}
          >
            <Input
              id={`plan-sms-${plan.id}`}
              type="number"
              min={0}
              step={1}
              value={draft.monthlySmsLimit}
              onChange={(event) =>
                setDraft((previous) => ({
                  ...previous,
                  monthlySmsLimit: event.target.value,
                }))
              }
            />
          </Field>
        </div>
        <div className="flex flex-wrap items-center gap-4">
          <label className="flex items-center gap-2 text-xs font-medium text-foreground">
            <input
              type="checkbox"
              checked={draft.automatedSmsEnabled}
              onChange={(event) =>
                setDraft((previous) => ({
                  ...previous,
                  automatedSmsEnabled: event.target.checked,
                }))
              }
              className="h-4 w-4 rounded border-line accent-paid"
            />
            Automated SMS
          </label>
          <label className="flex items-center gap-2 text-xs font-medium text-foreground">
            <input
              type="checkbox"
              checked={draft.isActive}
              onChange={(event) =>
                setDraft((previous) => ({
                  ...previous,
                  isActive: event.target.checked,
                }))
              }
              className="h-4 w-4 rounded border-line accent-paid"
            />
            Plan is active
          </label>
          <label className="flex items-center gap-2 text-xs font-medium text-foreground">
            <input
              type="checkbox"
              checked={draft.isDefault}
              onChange={(event) =>
                setDraft((previous) => ({
                  ...previous,
                  isDefault: event.target.checked,
                }))
              }
              className="h-4 w-4 rounded border-line accent-paid"
            />
            Default plan on sign-up
          </label>
        </div>
        <div className="flex justify-end">
          <Button type="submit" size="sm" disabled={saving}>
            <Save className="h-3.5 w-3.5" />
            {saving ? "Saving..." : "Save plan"}
          </Button>
        </div>
      </div>
    </form>
  );
}

export function AdminPlansView() {
  const [plans, setPlans] = useState<SubscriptionPlanRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [newPlan, setNewPlan] = useState({
    name: "",
    priceKes: "",
    termlyPriceKes: "",
    termDurationDays: "100",
    billingInterval: "monthly",
    maxChildren: "10",
    maxRoutes: "2",
    monthlySmsLimit: "30",
    automatedSmsEnabled: false,
  });

  useAutoDismiss(notice, () => setNotice(null));

  async function load() {
    const response = await fetch("/api/admin/plans");
    const payload = (await response.json().catch(() => null)) as {
      error?: string;
      plans?: SubscriptionPlanRow[];
    } | null;
    if (!response.ok) {
      throw new Error(payload?.error ?? "Could not load plans.");
    }
    setPlans(payload?.plans ?? []);
  }

  useEffect(() => {
    let cancelled = false;
    async function run() {
      try {
        await load();
      } catch (cause) {
        if (!cancelled) {
          setError(
            cause instanceof Error ? cause.message : "Could not load plans.",
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void run();
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setCreating(true);
    setError(null);
    try {
      const response = await fetch("/api/admin/plans", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newPlan.name,
          priceKes: Number(newPlan.priceKes),
          billingInterval: newPlan.billingInterval,
          maxChildren: Number(newPlan.maxChildren),
          maxRoutes: Number(newPlan.maxRoutes),
          monthlySmsLimit: Number(newPlan.monthlySmsLimit),
          monthlyPriceKes: Number(newPlan.priceKes),
          termlyPriceKes: Number(newPlan.termlyPriceKes),
          termDurationDays: Number(newPlan.termDurationDays),
          automatedSmsEnabled: newPlan.automatedSmsEnabled,
        }),
      });
      const payload = (await response.json().catch(() => null)) as {
        error?: string;
      } | null;
      if (!response.ok) {
        throw new Error(
          payload?.error ?? `Request failed (${response.status}).`,
        );
      }
      setNewPlan({
        name: "",
        priceKes: "",
        termlyPriceKes: "",
        termDurationDays: "100",
        billingInterval: "monthly",
        maxChildren: "10",
        maxRoutes: "2",
        monthlySmsLimit: "30",
        automatedSmsEnabled: false,
      });
      setNotice("Plan created.");
      await load();
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Could not create the plan.",
      );
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-foreground md:text-2xl">
          Paywall & plans
        </h1>
        <p className="mt-1 text-sm text-muted">
          Create tiers, set KES pricing and control what each plan includes.
        </p>
      </div>

      {error ? (
        <p className="rounded-md border border-overdue/20 bg-overdue/5 px-3 py-2 text-sm text-overdue">
          {error}
        </p>
      ) : null}
      {notice ? (
        <p className="rounded-md border border-paid/20 bg-paid/5 px-3 py-2 text-sm text-paid">
          {notice}
        </p>
      ) : null}

      <TrialSettingsCard />

      {loading ? (
        <div className="grid gap-4 lg:grid-cols-2" aria-busy="true" aria-label="Loading...">
          {[0, 1].map((index) => (
            <div
              key={index}
              className="rounded-lg border border-line bg-card p-4"
            >
              <div className="flex items-center justify-between gap-2">
                <SkeletonBlock className="h-4 w-28" />
                <SkeletonBlock className="h-5 w-16 rounded-full" />
              </div>
              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {[0, 1, 2, 3].map((field) => (
                  <SkeletonBlock key={field} className="h-10 w-full" />
                ))}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <>
          <div className="grid gap-4 lg:grid-cols-2">
            {plans.map((plan) => (
              <PlanEditor
                key={plan.id}
                plan={plan}
                onSaved={async (message) => {
                  setNotice(message);
                  await load();
                }}
              />
            ))}
          </div>

          <form
            onSubmit={handleCreate}
            className="rounded-lg border border-line bg-card p-4"
          >
            <h2 className="text-sm font-semibold text-foreground">
              Create a plan
            </h2>
            <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <Field label="Plan name" htmlFor="new-plan-name">
                <Input
                  id="new-plan-name"
                  value={newPlan.name}
                  onChange={(event) =>
                    setNewPlan((previous) => ({
                      ...previous,
                      name: event.target.value,
                    }))
                  }
                  placeholder="e.g. School Van Basic"
                  required
                />
              </Field>
              <Field label="Monthly price (KES)" htmlFor="new-plan-price">
                <Input
                  id="new-plan-price"
                  type="number"
                  min={0}
                  step={1}
                  value={newPlan.priceKes}
                  onChange={(event) =>
                    setNewPlan((previous) => ({
                      ...previous,
                      priceKes: event.target.value,
                    }))
                  }
                />
              </Field>
              <Field label="Termly price (KES)" htmlFor="new-plan-termly">
                <Input
                  id="new-plan-termly"
                  type="number"
                  min={0}
                  step={1}
                  value={newPlan.termlyPriceKes}
                  onChange={(event) =>
                    setNewPlan((previous) => ({
                      ...previous,
                      termlyPriceKes: event.target.value,
                    }))
                  }
                />
              </Field>
              <Field
                label="Term duration (days)"
                htmlFor="new-plan-termdays"
              >
                <Input
                  id="new-plan-termdays"
                  type="number"
                  min={1}
                  step={1}
                  value={newPlan.termDurationDays}
                  onChange={(event) =>
                    setNewPlan((previous) => ({
                      ...previous,
                      termDurationDays: event.target.value,
                    }))
                  }
                />
              </Field>
              <Field label="Billing interval" htmlFor="new-plan-interval">
                <Select
                  id="new-plan-interval"
                  value={newPlan.billingInterval}
                  onChange={(event) =>
                    setNewPlan((previous) => ({
                      ...previous,
                      billingInterval: event.target.value,
                    }))
                  }
                >
                  {INTERVALS.map((interval) => (
                    <option key={interval} value={interval}>
                      {interval}
                    </option>
                  ))}
                </Select>
              </Field>
              <Field label="Max children" htmlFor="new-plan-children">
                <Input
                  id="new-plan-children"
                  type="number"
                  min={0}
                  step={1}
                  value={newPlan.maxChildren}
                  onChange={(event) =>
                    setNewPlan((previous) => ({
                      ...previous,
                      maxChildren: event.target.value,
                    }))
                  }
                />
              </Field>
              <Field label="Max routes" htmlFor="new-plan-routes">
                <Input
                  id="new-plan-routes"
                  type="number"
                  min={0}
                  step={1}
                  value={newPlan.maxRoutes}
                  onChange={(event) =>
                    setNewPlan((previous) => ({
                      ...previous,
                      maxRoutes: event.target.value,
                    }))
                  }
                />
              </Field>
              <Field label="Monthly SMS quota" htmlFor="new-plan-sms">
                <Input
                  id="new-plan-sms"
                  type="number"
                  min={0}
                  step={1}
                  value={newPlan.monthlySmsLimit}
                  onChange={(event) =>
                    setNewPlan((previous) => ({
                      ...previous,
                      monthlySmsLimit: event.target.value,
                    }))
                  }
                />
              </Field>
              <label className="flex items-center gap-2 self-end pb-2 text-xs font-medium text-foreground">
                <input
                  type="checkbox"
                  checked={newPlan.automatedSmsEnabled}
                  onChange={(event) =>
                    setNewPlan((previous) => ({
                      ...previous,
                      automatedSmsEnabled: event.target.checked,
                    }))
                  }
                  className="h-4 w-4 rounded border-line accent-paid"
                />
                Automated SMS
              </label>
            </div>
            <div className="mt-3 flex justify-end">
              <Button type="submit" disabled={creating}>
                <Plus className="h-4 w-4" />
                {creating ? "Creating..." : "Create plan"}
              </Button>
            </div>
          </form>
        </>
      )}
    </div>
  );
}
