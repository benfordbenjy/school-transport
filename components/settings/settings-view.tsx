"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import {
  Building2,
  Bus,
  ChevronRight,
  CreditCard,
  ExternalLink,
  LockKeyhole,
  MessageSquareText,
  Pencil,
  Plus,
  Save,
  Trash2,
  X,
} from "lucide-react";
import type { OperatorRow, RouteRow } from "@/types/database";
import { createClient } from "@/lib/supabase/client";
import { getRoutes } from "@/lib/queries";
import { cn, initials } from "@/lib/utils";
import { useAutoDismiss } from "@/lib/use-auto-dismiss";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { SectionCard } from "@/components/ui/section-card";
import { SkeletonBlock } from "@/components/ui/skeleton";
import { PageHeader } from "@/components/layout/page-header";
import { useOperator } from "@/components/providers/operator-provider";
import { resolvePlanAccess } from "@/lib/plan";
import {
  UpgradePrompt,
  type UpgradePromptState,
} from "@/components/ui/upgrade-prompt";
import { SmsUsageMeter } from "@/components/sms/sms-usage-meter";
import { CollectionTargetsCard } from "./collection-targets-card";
import { DarajaCallbacksCard } from "./daraja-callbacks-card";
import { PaymentMethodsCard } from "./payment-methods-card";
import { ReminderRulesCard } from "./reminder-rules-card";
import { StaffPinModal } from "./staff-pin-modal";

function Toggle({
  label,
  description,
  checked,
  onChange,
}: {
  label: string;
  description: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <div className="flex items-start justify-between gap-4 py-3">
      <div>
        <p className="text-sm font-medium text-foreground">{label}</p>
        <p className="mt-0.5 text-xs text-muted">{description}</p>
      </div>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label}
        onClick={() => onChange(!checked)}
        className="flex h-12 w-[68px] shrink-0 items-center justify-center p-3"
      >
        <span
          className={cn(
            "relative h-6 w-11 rounded-full transition-colors",
            checked ? "bg-paid" : "bg-line",
          )}
        >
          <span
            className={cn(
              "absolute top-0.5 left-0.5 h-5 w-5 rounded-full bg-white shadow-sm transition-transform",
              checked ? "translate-x-5" : "translate-x-0",
            )}
          />
        </span>
      </button>
    </div>
  );
}

function Notice({
  message,
  tone,
  onDismiss,
}: {
  message: string;
  tone: "paid" | "overdue";
  onDismiss: () => void;
}) {
  return (
    <div
      className={cn(
        "flex items-center justify-between gap-3 rounded-md border px-3 py-2 text-sm",
        tone === "paid"
          ? "border-paid/20 bg-paid/5 text-paid"
          : "border-overdue/20 bg-overdue/5 text-overdue",
      )}
    >
      <span>{message}</span>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss"
        className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md hover:bg-foreground/5"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}

function ProfileCard({
  operator,
  onSaved,
}: {
  operator: OperatorRow;
  onSaved: (message: string) => void;
}) {
  const [profile, setProfile] = useState({
    businessName: operator.business_name,
    ownerName: operator.owner_name,
    phone: operator.phone ?? "",
    email: operator.email,
    county: operator.county ?? "",
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const { error: updateError } = await createClient()
        .from("operators")
        .update({
          business_name: profile.businessName.trim(),
          owner_name: profile.ownerName.trim(),
          phone: profile.phone.trim() || null,
          email: profile.email.trim(),
          county: profile.county.trim() || null,
        })
        .eq("id", operator.id);
      if (updateError) throw new Error(updateError.message);
      onSaved("Operator profile saved.");
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Could not save the profile.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <SectionCard
      title="Operator profile"
      description="Shown on receipts and parent SMS messages."
      icon={Building2}
    >
      {error ? (
        <p className="mb-4 rounded-md border border-overdue/20 bg-overdue/5 px-3 py-2 text-xs text-overdue">
          {error}
        </p>
      ) : null}
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="flex items-center gap-3">
          <span className="flex h-12 w-12 items-center justify-center rounded-full bg-paid/10 text-sm font-semibold text-paid">
            {initials(profile.ownerName || "Operator")}
          </span>
          <div>
            <p className="text-sm font-medium text-foreground">
              {profile.businessName || "Your shuttle"}
            </p>
            <p className="text-xs text-muted">
              Operator account{profile.county ? ` · ${profile.county}` : ""}
            </p>
          </div>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="Business name" htmlFor="profile-business">
            <Input
              id="profile-business"
              value={profile.businessName}
              onChange={(event) =>
                setProfile((previous) => ({
                  ...previous,
                  businessName: event.target.value,
                }))
              }
              required
            />
          </Field>
          <Field label="Owner name" htmlFor="profile-owner">
            <Input
              id="profile-owner"
              value={profile.ownerName}
              onChange={(event) =>
                setProfile((previous) => ({
                  ...previous,
                  ownerName: event.target.value,
                }))
              }
            />
          </Field>
          <Field label="Phone number" htmlFor="profile-phone">
            <Input
              id="profile-phone"
              type="tel"
              value={profile.phone}
              onChange={(event) =>
                setProfile((previous) => ({
                  ...previous,
                  phone: event.target.value,
                }))
              }
            />
          </Field>
          <Field label="Email address" htmlFor="profile-email">
            <Input
              id="profile-email"
              type="email"
              value={profile.email}
              onChange={(event) =>
                setProfile((previous) => ({
                  ...previous,
                  email: event.target.value,
                }))
              }
              required
            />
          </Field>
          <Field label="County" htmlFor="profile-county">
            <Input
              id="profile-county"
              value={profile.county}
              onChange={(event) =>
                setProfile((previous) => ({
                  ...previous,
                  county: event.target.value,
                }))
              }
              placeholder="e.g. Nairobi"
            />
          </Field>
        </div>
        <div className="flex justify-end">
          <Button type="submit" disabled={saving}>
            <Save className="h-4 w-4" />
            {saving ? "Saving..." : "Save profile"}
          </Button>
        </div>
      </form>
    </SectionCard>
  );
}

interface RouteFormState {
  id: string | null;
  name: string;
  stops: string;
  vanRegistration: string;
  driverName: string;
  driverPhone: string;
  matronName: string;
  matronPhone: string;
}

const emptyRouteForm: RouteFormState = {
  id: null,
  name: "",
  stops: "",
  vanRegistration: "",
  driverName: "",
  driverPhone: "",
  matronName: "",
  matronPhone: "",
};

function RoutesCard({
  operator,
  routes,
  error,
  maxRoutes,
  blockedReason,
  onUpgrade,
  onAdded,
}: {
  operator: OperatorRow;
  routes: RouteRow[];
  error: string | null;
  maxRoutes: number;
  blockedReason: string | null;
  onUpgrade: (prompt: UpgradePromptState) => void;
  onAdded: (message: string) => Promise<void>;
}) {
  const [form, setForm] = useState<RouteFormState>(emptyRouteForm);
  const [saving, setSaving] = useState(false);
  const [removingId, setRemovingId] = useState<string | null>(null);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [pinRoute, setPinRoute] = useState<RouteRow | null>(null);

  function updateForm<K extends keyof RouteFormState>(
    key: K,
    value: RouteFormState[K],
  ) {
    setForm((previous) => ({ ...previous, [key]: value }));
  }

  function startEdit(route: RouteRow) {
    setForm({
      id: route.id,
      name: route.name,
      stops: route.stops.join(", "),
      vanRegistration: route.van_registration ?? "",
      driverName: route.driver_name ?? "",
      driverPhone: route.driver_phone ?? "",
      matronName: route.matron_name ?? "",
      matronPhone: route.matron_phone ?? "",
    });
    setConfirmingId(null);
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (blockedReason) {
      onUpgrade({ title: "Account unavailable", message: blockedReason });
      return;
    }
    if (!form.id && routes.length >= maxRoutes) {
      onUpgrade({
        title: "Plan limit reached",
        message: `Your plan allows ${maxRoutes} route${maxRoutes === 1 ? "" : "s"}. Upgrade to add more vehicles or routes.`,
      });
      return;
    }
    setSaving(true);
    setFormError(null);
    try {
      const supabase = createClient();
      const payload = {
        name: form.name.trim(),
        stops: form.stops
          .split(",")
          .map((stop) => stop.trim())
          .filter(Boolean),
        van_registration: form.vanRegistration.trim() || null,
        driver_name: form.driverName.trim() || null,
        driver_phone: form.driverPhone.trim() || null,
        matron_name: form.matronName.trim() || null,
        matron_phone: form.matronPhone.trim() || null,
      };
      if (form.id) {
        const { error: updateError } = await supabase
          .from("routes")
          .update(payload)
          .eq("id", form.id);
        if (updateError) throw new Error(updateError.message);
      } else {
        const { error: insertError } = await supabase
          .from("routes")
          .insert({ operator_id: operator.id, ...payload });
        if (insertError) throw new Error(insertError.message);
      }
      const wasEditing = form.id !== null;
      setForm(emptyRouteForm);
      await onAdded(wasEditing ? "Route updated." : "Route added.");
    } catch (cause) {
      setFormError(
        cause instanceof Error ? cause.message : "Could not save the route.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleRemove(route: RouteRow) {
    if (confirmingId !== route.id) {
      setConfirmingId(route.id);
      return;
    }
    setRemovingId(route.id);
    setFormError(null);
    try {
      const supabase = createClient();
      const { error: deleteError } = await supabase
        .from("routes")
        .delete()
        .eq("id", route.id);
      if (deleteError) throw new Error(deleteError.message);
      setConfirmingId(null);
      if (form.id === route.id) setForm(emptyRouteForm);
      await onAdded("Route removed.");
    } catch (cause) {
      setFormError(
        cause instanceof Error ? cause.message : "Could not remove the route.",
      );
    } finally {
      setRemovingId(null);
    }
  }

  return (
    <SectionCard
      title="Routes & vans"
      description="The routes and vehicles your children ride."
      icon={Bus}
    >
      <div className="space-y-4">
        {error || formError ? (
          <p className="rounded-md border border-overdue/20 bg-overdue/5 px-3 py-2 text-xs text-overdue">
            {formError ?? error}
          </p>
        ) : null}

        {routes.length > 0 ? (
          <ul className="divide-y divide-line">
            {routes.map((route) => (
              <li key={route.id} className="py-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-foreground">
                      {route.name}
                    </p>
                    <p className="truncate text-xs text-muted">
                      {route.stops.length > 0
                        ? route.stops.join(" · ")
                        : "No stops listed"}
                    </p>
                    {route.driver_name || route.matron_name ? (
                      <p className="truncate text-xs text-muted">
                        {route.driver_name
                          ? `Driver ${route.driver_name}`
                          : ""}
                        {route.driver_name && route.matron_name ? " · " : ""}
                        {route.matron_name
                          ? `Matron ${route.matron_name}`
                          : ""}
                      </p>
                    ) : null}
                  </div>
                  <Badge tone="neutral">
                    {route.van_registration ?? "No van"}
                  </Badge>
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => startEdit(route)}
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    Edit
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => setPinRoute(route)}
                  >
                    <LockKeyhole className="h-3.5 w-3.5" />
                    {route.staff_pin_hash ? "PIN set" : "Set PIN"}
                  </Button>
                  <a
                    href={`/pickup/${route.id}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-12 items-center gap-1.5 rounded-md border border-line bg-card px-3 text-xs font-medium text-foreground hover:bg-background md:h-9"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    Pickup view
                  </a>
                  <Button
                    size="sm"
                    variant={confirmingId === route.id ? "danger" : "ghost"}
                    onClick={() => void handleRemove(route)}
                    disabled={removingId === route.id}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    {removingId === route.id
                      ? "Removing..."
                      : confirmingId === route.id
                        ? "Confirm remove"
                        : "Remove"}
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="rounded-md border border-dashed border-line px-3 py-4 text-center text-xs text-muted">
            No routes yet. Add your first route below.
          </p>
        )}

        <form
          onSubmit={handleSubmit}
          className="space-y-3 rounded-md border border-line bg-background/40 p-3"
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-semibold tracking-wide text-muted uppercase">
              {form.id ? "Edit route / van" : "Add a route / van"}
            </h3>
            {form.id ? (
              <button
                type="button"
                onClick={() => setForm(emptyRouteForm)}
                className="flex h-8 items-center gap-1 rounded-md px-2 text-xs text-muted hover:bg-background hover:text-foreground"
              >
                <X className="h-3.5 w-3.5" />
                Cancel
              </button>
            ) : null}
          </div>
          <div className="grid gap-3 md:grid-cols-2">
            <Field label="Route name" htmlFor="route-name">
              <Input
                id="route-name"
                value={form.name}
                onChange={(event) => updateForm("name", event.target.value)}
                placeholder="e.g. Ruiru - Kamakis"
                required
              />
            </Field>
            <Field label="Van registration" htmlFor="route-van">
              <Input
                id="route-van"
                value={form.vanRegistration}
                onChange={(event) =>
                  updateForm("vanRegistration", event.target.value)
                }
                placeholder="e.g. KDG 412M"
              />
            </Field>
            <Field label="Driver name" htmlFor="route-driver">
              <Input
                id="route-driver"
                value={form.driverName}
                onChange={(event) =>
                  updateForm("driverName", event.target.value)
                }
                placeholder="e.g. Samuel Kariuki"
              />
            </Field>
            <Field label="Driver phone" htmlFor="route-driver-phone">
              <Input
                id="route-driver-phone"
                type="tel"
                value={form.driverPhone}
                onChange={(event) =>
                  updateForm("driverPhone", event.target.value)
                }
                placeholder="+254 7XX XXX XXX"
              />
            </Field>
            <Field label="Matron name" htmlFor="route-matron">
              <Input
                id="route-matron"
                value={form.matronName}
                onChange={(event) =>
                  updateForm("matronName", event.target.value)
                }
                placeholder="e.g. Mary Njoki"
              />
            </Field>
            <Field label="Matron phone" htmlFor="route-matron-phone">
              <Input
                id="route-matron-phone"
                type="tel"
                value={form.matronPhone}
                onChange={(event) =>
                  updateForm("matronPhone", event.target.value)
                }
                placeholder="+254 7XX XXX XXX"
              />
            </Field>
          </div>
          <Field
            label="Stops"
            htmlFor="route-stops"
            hint="Separate stops with commas."
          >
            <Input
              id="route-stops"
              value={form.stops}
              onChange={(event) => updateForm("stops", event.target.value)}
              placeholder="Ruiru, Kamakis, Thika Road"
            />
          </Field>
          <div className="flex justify-end">
            <Button type="submit" disabled={saving}>
              <Plus className="h-4 w-4" />
              {saving
                ? "Saving..."
                : form.id
                  ? "Save route"
                  : "Add route"}
            </Button>
          </div>
        </form>

        {pinRoute ? (
          <StaffPinModal
            route={pinRoute}
            onClose={() => setPinRoute(null)}
            onSaved={async (message) => {
              setPinRoute(null);
              await onAdded(message);
            }}
          />
        ) : null}
      </div>
    </SectionCard>
  );
}

function HashbackCard({
  operator,
  onSaved,
}: {
  operator: OperatorRow;
  onSaved: (message: string) => void;
}) {
  const [senderId, setSenderId] = useState(operator.sender_id ?? "");
  const [overdueReminders, setOverdueReminders] = useState(
    operator.overdue_reminders_enabled,
  );
  const [paymentReceipts, setPaymentReceipts] = useState(
    operator.payment_receipts_enabled,
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const { error: updateError } = await createClient()
        .from("operators")
        .update({
          sender_id: senderId.trim().toUpperCase() || null,
          overdue_reminders_enabled: overdueReminders,
          payment_receipts_enabled: paymentReceipts,
        })
        .eq("id", operator.id);
      if (updateError) throw new Error(updateError.message);
      onSaved("HashBack SMS settings saved.");
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Could not save the SMS settings.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <SectionCard
      title="HashBack SMS"
      description="Sender identity and automatic messages."
      icon={MessageSquareText}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error ? (
          <p className="rounded-md border border-overdue/20 bg-overdue/5 px-3 py-2 text-xs text-overdue">
            {error}
          </p>
        ) : null}
        <div className="flex flex-wrap items-center gap-2">
          <Badge tone="due">Sandbox mode</Badge>
          <Badge tone="neutral">API key from environment</Badge>
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <Field
            label="Sender ID"
            htmlFor="hashback-sender"
            hint="Up to 11 characters, shown on the parent's phone."
          >
            <Input
              id="hashback-sender"
              maxLength={11}
              value={senderId}
              onChange={(event) => setSenderId(event.target.value.toUpperCase())}
              placeholder="e.g. BARAKA"
            />
          </Field>
        </div>
        <div className="divide-y divide-line rounded-md border border-line px-3">
          <Toggle
            label="Overdue payment reminders"
            description="Send an SMS when a balance passes its due date."
            checked={overdueReminders}
            onChange={setOverdueReminders}
          />
          <Toggle
            label="Payment receipts"
            description="Send a receipt SMS after every recorded payment."
            checked={paymentReceipts}
            onChange={setPaymentReceipts}
          />
        </div>
        <p className="text-xs text-muted">
          SMS credit balance is read from HashBack once the API key is
          configured.
        </p>
        <div className="flex justify-end">
          <Button type="submit" disabled={saving}>
            <Save className="h-4 w-4" />
            {saving ? "Saving..." : "Save SMS settings"}
          </Button>
        </div>
      </form>
    </SectionCard>
  );
}

export function SettingsView({
  appOrigin,
  hasCallbackSecret,
}: {
  appOrigin: string;
  hasCallbackSecret: boolean;
}) {
  const { operator, plan, loading, error: operatorError, refresh } =
    useOperator();
  const access = resolvePlanAccess(operator, plan);
  const [upgrade, setUpgrade] = useState<UpgradePromptState | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [routes, setRoutes] = useState<RouteRow[]>([]);

  useAutoDismiss(notice, () => setNotice(null));
  const [routesError, setRoutesError] = useState<string | null>(null);

  async function reloadRoutes() {
    if (!operator) return;
    const operatorId = operator.id;
    try {
      const list = await getRoutes(createClient(), operatorId);
      setRoutes(list);
      setRoutesError(null);
    } catch (cause) {
      setRoutesError(
        cause instanceof Error ? cause.message : "Could not load routes.",
      );
    }
  }

  useEffect(() => {
    if (!operator) return;
    const operatorId = operator.id;
    let cancelled = false;

    async function load() {
      try {
        const list = await getRoutes(createClient(), operatorId);
        if (!cancelled) {
          setRoutes(list);
          setRoutesError(null);
        }
      } catch (cause) {
        if (!cancelled) {
          setRoutesError(
            cause instanceof Error ? cause.message : "Could not load routes.",
          );
        }
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [operator]);

  if (loading) {
    return (
      <div className="space-y-5" aria-busy="true" aria-label="Loading...">
        {[0, 1, 2].map((index) => (
          <div
            key={index}
            className="rounded-lg border border-line bg-card p-4 md:p-5"
          >
            <SkeletonBlock className="h-4 w-36" />
            <SkeletonBlock className="mt-2 h-3 w-52" />
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              {[0, 1, 2, 3].map((field) => (
                <SkeletonBlock key={field} className="h-10 w-full" />
              ))}
            </div>
          </div>
        ))}
      </div>
    );
  }

  if (operatorError || !operator) {
    return (
      <div className="space-y-4">
        <PageHeader title="Settings" />
        <p className="rounded-md border border-overdue/20 bg-overdue/5 px-3 py-2 text-sm text-overdue">
          {operatorError ?? "Operator profile not found."}
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Settings"
        description="Your business profile, fleet, payment and SMS setup."
      />

      {notice ? (
        <Notice message={notice} tone="paid" onDismiss={() => setNotice(null)} />
      ) : null}

      <Link
        href="/plans"
        className="flex items-center gap-3 rounded-lg border border-line bg-card p-4 hover:bg-background md:hidden"
      >
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-paid/10 text-paid">
          <CreditCard className="h-5 w-5" aria-hidden="true" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-foreground">
            Subscription & Plan
          </p>
          <p className="truncate text-xs text-muted">
            {access.planName} · view usage and upgrade
          </p>
        </div>
        <ChevronRight className="h-4 w-4 text-muted" aria-hidden="true" />
      </Link>

      <ProfileCard
        key={operator.id}
        operator={operator}
        onSaved={(message) => {
          setNotice(message);
          refresh();
        }}
      />

      <CollectionTargetsCard
        key={`targets-${operator.id}`}
        operator={operator}
        onSaved={(message) => {
          setNotice(message);
          refresh();
        }}
      />

      <div className="grid gap-5 lg:grid-cols-2">
        <RoutesCard
          operator={operator}
          routes={routes}
          error={routesError}
          maxRoutes={access.maxRoutes}
          blockedReason={access.blocked ? access.blockReason : null}
          onUpgrade={setUpgrade}
          onAdded={async (message) => {
            setNotice(message);
            await reloadRoutes();
          }}
        />
        <PaymentMethodsCard appOrigin={appOrigin} />
      </div>

      <DarajaCallbacksCard
        appOrigin={appOrigin}
        hasCallbackSecret={hasCallbackSecret}
      />

      <SmsUsageMeter />

      <HashbackCard operator={operator} onSaved={setNotice} />

      <ReminderRulesCard operatorId={operator.id} />

      {upgrade ? (
        <UpgradePrompt prompt={upgrade} onClose={() => setUpgrade(null)} />
      ) : null}
    </div>
  );
}
