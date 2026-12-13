"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import {
  Building2,
  Bus,
  CreditCard,
  MessageSquareText,
  Save,
  X,
  type LucideIcon,
} from "lucide-react";
import type { HashbackSettings, MpesaSettings } from "@/types";
import {
  hashbackSettings,
  mpesaSettings,
  operator,
  routes,
  vehicles,
} from "@/lib/dummy-data";
import { cn, initials } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { PageHeader } from "@/components/layout/page-header";

function SectionCard({
  title,
  description,
  icon: Icon,
  children,
}: {
  title: string;
  description: string;
  icon: LucideIcon;
  children: ReactNode;
}) {
  return (
    <section className="rounded-lg border border-line bg-card">
      <div className="flex items-start gap-3 border-b border-line px-4 py-4 md:px-5">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-background text-muted">
          <Icon className="h-4 w-4" aria-hidden="true" />
        </span>
        <div>
          <h2 className="text-sm font-semibold text-foreground">{title}</h2>
          <p className="mt-0.5 text-xs text-muted">{description}</p>
        </div>
      </div>
      <div className="px-4 py-4 md:px-5">{children}</div>
    </section>
  );
}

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
        className="-m-3 flex h-12 w-[68px] shrink-0 items-center justify-center p-3"
      >
        <span
          className={cn(
            "relative h-6 w-11 rounded-full transition-colors",
            checked ? "bg-paid" : "bg-line",
          )}
        >
          <span
            className={cn(
              "absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-transform",
              checked ? "translate-x-[22px]" : "translate-x-0.5",
            )}
          />
        </span>
      </button>
    </div>
  );
}

export function SettingsView() {
  const [notice, setNotice] = useState<string | null>(null);
  const [profile, setProfile] = useState({
    businessName: operator.businessName,
    ownerName: operator.ownerName,
    phone: operator.phone ?? "",
    email: operator.email,
    county: operator.county ?? "",
  });
  const [mpesa, setMpesa] = useState<MpesaSettings>(mpesaSettings);
  const [hashback, setHashback] =
    useState<HashbackSettings>(hashbackSettings);

  function handleSaveProfile(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice("Operator profile saved (prototype).");
  }

  function handleSaveMpesa(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice("M-Pesa payment details saved (prototype).");
  }

  function handleSaveHashback(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice("HashBack SMS settings saved (prototype).");
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Settings"
        description="Your business profile, fleet, payment and SMS setup."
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

      <SectionCard
        title="Operator profile"
        description="Shown on receipts and parent SMS messages."
        icon={Building2}
      >
        <form onSubmit={handleSaveProfile} className="space-y-4">
          <div className="flex items-center gap-3">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-paid/10 text-sm font-semibold text-paid">
              {initials(profile.ownerName || operator.ownerName)}
            </span>
            <div>
              <p className="text-sm font-medium text-foreground">
                {profile.businessName}
              </p>
              <p className="text-xs text-muted">
                Operator account · {profile.county}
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
                required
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
                required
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
            <Button type="submit">
              <Save className="h-4 w-4" />
              Save profile
            </Button>
          </div>
        </form>
      </SectionCard>

      <div className="grid gap-5 lg:grid-cols-2">
        <SectionCard
          title="Routes & vans"
          description="The routes and vehicles your children ride."
          icon={Bus}
        >
          <div className="space-y-4">
            <div>
              <h3 className="text-xs font-semibold tracking-wide text-muted uppercase">
                Routes
              </h3>
              <ul className="mt-1 divide-y divide-line">
                {routes.map((route) => {
                  const van = vehicles.find(
                    (vehicle) => vehicle.id === route.vehicleId,
                  );
                  return (
                    <li
                      key={route.id}
                      className="flex items-start justify-between gap-3 py-2.5"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-medium text-foreground">
                          {route.name}
                        </p>
                        <p className="truncate text-xs text-muted">
                          {route.stops.join(" · ")}
                        </p>
                      </div>
                      <Badge tone="neutral">
                        {van?.registration ?? "No van"}
                      </Badge>
                    </li>
                  );
                })}
              </ul>
            </div>
            <div>
              <h3 className="text-xs font-semibold tracking-wide text-muted uppercase">
                Vans
              </h3>
              <ul className="mt-1 divide-y divide-line">
                {vehicles.map((vehicle) => (
                  <li
                    key={vehicle.id}
                    className="flex items-center justify-between gap-3 py-2.5"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-foreground">
                        {vehicle.registration}
                      </p>
                      <p className="truncate text-xs text-muted">
                        {vehicle.driverName} · {vehicle.driverPhone}
                      </p>
                    </div>
                    <Badge tone="info">{vehicle.capacity} seats</Badge>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </SectionCard>

        <SectionCard
          title="M-Pesa payment methods"
          description="Where parents send school transport payments."
          icon={CreditCard}
        >
          <form onSubmit={handleSaveMpesa} className="space-y-4">
            <div className="grid gap-4 md:grid-cols-2">
              <Field label="Paybill number" htmlFor="mpesa-paybill">
                <Input
                  id="mpesa-paybill"
                  inputMode="numeric"
                  value={mpesa.paybillNumber}
                  onChange={(event) =>
                    setMpesa((previous) => ({
                      ...previous,
                      paybillNumber: event.target.value,
                    }))
                  }
                />
              </Field>
              <Field label="Paybill account" htmlFor="mpesa-account">
                <Input
                  id="mpesa-account"
                  value={mpesa.paybillAccount}
                  onChange={(event) =>
                    setMpesa((previous) => ({
                      ...previous,
                      paybillAccount: event.target.value.toUpperCase(),
                    }))
                  }
                />
              </Field>
              <Field label="Till number" htmlFor="mpesa-till">
                <Input
                  id="mpesa-till"
                  inputMode="numeric"
                  value={mpesa.tillNumber}
                  onChange={(event) =>
                    setMpesa((previous) => ({
                      ...previous,
                      tillNumber: event.target.value,
                    }))
                  }
                />
              </Field>
            </div>
            <p className="text-xs leading-5 text-muted">
              Parents pay using these numbers. Receipts are matched to children
              by account name.
            </p>
            <div className="flex justify-end">
              <Button type="submit">
                <Save className="h-4 w-4" />
                Save M-Pesa
              </Button>
            </div>
          </form>
        </SectionCard>
      </div>

      <SectionCard
        title="HashBack SMS"
        description="Sender identity, credits and automatic messages."
        icon={MessageSquareText}
      >
        <form onSubmit={handleSaveHashback} className="space-y-4">
          <div className="flex flex-wrap items-center gap-2">
            <Badge tone="paid">
              {hashback.creditBalance.toLocaleString("en-KE")} SMS credits
            </Badge>
            <Badge tone="due">Sandbox mode</Badge>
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
                value={hashback.senderId}
                onChange={(event) =>
                  setHashback((previous) => ({
                    ...previous,
                    senderId: event.target.value.toUpperCase(),
                  }))
                }
              />
            </Field>
          </div>
          <div className="divide-y divide-line rounded-md border border-line px-3">
            <Toggle
              label="Overdue payment reminders"
              description="Send an SMS when a balance passes its due date."
              checked={hashback.overdueReminders}
              onChange={(checked) =>
                setHashback((previous) => ({
                  ...previous,
                  overdueReminders: checked,
                }))
              }
            />
            <Toggle
              label="Payment receipts"
              description="Send a receipt SMS after every recorded payment."
              checked={hashback.paymentReceipts}
              onChange={(checked) =>
                setHashback((previous) => ({
                  ...previous,
                  paymentReceipts: checked,
                }))
              }
            />
          </div>
          <div className="flex justify-end">
            <Button type="submit">
              <Save className="h-4 w-4" />
              Save SMS settings
            </Button>
          </div>
        </form>
      </SectionCard>
    </div>
  );
}
