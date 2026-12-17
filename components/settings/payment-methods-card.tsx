"use client";

import { useEffect, useState, type FormEvent } from "react";
import {
  CreditCard,
  Pencil,
  Plus,
  Power,
  ShieldCheck,
  Smartphone,
  Star,
  X,
} from "lucide-react";
import type {
  PaybillAccountRule,
  PaymentMethodKind,
  PaymentMethodRow,
} from "@/types/database";
import type { RegisterCallbacksResult } from "@/lib/mpesa";
import { createClient } from "@/lib/supabase/client";
import { useAutoDismiss } from "@/lib/use-auto-dismiss";
import { Badge } from "@/components/ui/badge";
import { SkeletonBlock } from "@/components/ui/skeleton";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/field";
import { SectionCard } from "@/components/ui/section-card";
import {
  ConnectMpesaWizard,
  type ConnectMpesaResult,
} from "./connect-mpesa-wizard";

interface MethodFormState {
  id: string | null;
  kind: PaymentMethodKind;
  paybillNumber: string;
  accountRule: PaybillAccountRule;
  tillNumber: string;
  storeShortcode: string;
  darajaConsumerKey: string;
  darajaConsumerSecret: string;
  darajaPasskey: string;
  isActive: boolean;
  isDefault: boolean;
}

const emptyForm: MethodFormState = {
  id: null,
  kind: "paybill",
  paybillNumber: "",
  accountRule: "child_code",
  tillNumber: "",
  storeShortcode: "",
  darajaConsumerKey: "",
  darajaConsumerSecret: "",
  darajaPasskey: "",
  isActive: true,
  isDefault: false,
};

function toForm(method: PaymentMethodRow): MethodFormState {
  return {
    id: method.id,
    kind: method.kind,
    paybillNumber: method.paybill_number ?? "",
    accountRule: method.paybill_account_rule ?? "child_code",
    tillNumber: method.till_number ?? "",
    storeShortcode: method.store_shortcode ?? "",
    darajaConsumerKey: method.daraja_consumer_key ?? "",
    darajaConsumerSecret: method.daraja_consumer_secret ?? "",
    darajaPasskey: method.daraja_passkey ?? "",
    isActive: method.is_active,
    isDefault: method.is_default,
  };
}

function methodLabel(method: PaymentMethodRow): string {
  return method.kind === "paybill"
    ? `Paybill ${method.paybill_number ?? ""}`
    : `Till ${method.till_number ?? ""}`;
}

function smsInstructions(form: MethodFormState): string {
  if (form.kind === "paybill") {
    const account =
      form.accountRule === "child_code" ? "ZAWADI-01" : "254723456789";
    return `M-Pesa: Paybill ${form.paybillNumber || "XXXXXX"}, Account ${account}.`;
  }
  return `M-Pesa: Buy Goods Till ${form.tillNumber || "XXXXXX"} (${form.storeShortcode || "Store"}).`;
}

export function PaymentMethodsCard({ appOrigin }: { appOrigin: string }) {
  const [operatorId, setOperatorId] = useState<string | null>(null);
  const [wizardOpen, setWizardOpen] = useState(false);
  const [registering, setRegistering] = useState(false);
  const [registerResult, setRegisterResult] =
    useState<RegisterCallbacksResult | null>(null);
  const [methods, setMethods] = useState<PaymentMethodRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [form, setForm] = useState<MethodFormState>(emptyForm);

  useAutoDismiss(notice, () => setNotice(null));

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const supabase = createClient();
        const { data: userData, error: userError } =
          await supabase.auth.getUser();
        if (userError || !userData.user) {
          throw new Error(userError?.message ?? "No signed-in operator.");
        }
        const { data: operatorRow, error: operatorError } = await supabase
          .from("operators")
          .select("id")
          .eq("auth_user_id", userData.user.id)
          .single();
        if (operatorError) throw new Error(operatorError.message);
        const { data, error: methodsError } = await supabase
          .from("payment_methods")
          .select("*")
          .eq("operator_id", operatorRow.id)
          .order("created_at", { ascending: true });
        if (methodsError) throw new Error(methodsError.message);
        if (!cancelled) {
          setOperatorId(operatorRow.id);
          setMethods(data ?? []);
        }
      } catch (cause) {
        if (!cancelled) {
          setError(
            cause instanceof Error
              ? cause.message
              : "Could not load payment methods.",
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, []);

  function updateForm<K extends keyof MethodFormState>(
    key: K,
    value: MethodFormState[K],
  ) {
    setForm((previous) => ({ ...previous, [key]: value }));
  }

  const darajaStatus: "connected" | "pending" | "not_connected" =
    methods.length === 0
      ? "not_connected"
      : methods.some(
            (method) =>
              method.is_active &&
              method.daraja_consumer_key &&
              method.daraja_consumer_secret &&
              method.daraja_passkey,
          )
        ? "connected"
        : "pending";

  const darajaMethod =
    methods.find(
      (method) =>
        method.is_active &&
        method.is_default &&
        method.daraja_consumer_key &&
        method.daraja_consumer_secret,
    ) ??
    methods.find(
      (method) =>
        method.is_active &&
        method.daraja_consumer_key &&
        method.daraja_consumer_secret,
    ) ??
    null;

  async function handleRegisterCallbacks() {
    if (!darajaMethod) return;
    setRegistering(true);
    setRegisterResult(null);
    setError(null);
    try {
      const response = await fetch("/api/mpesa/register-callbacks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ paymentMethodId: darajaMethod.id }),
      });
      const payload = (await response.json().catch(() => null)) as
        | (RegisterCallbacksResult & { error?: string })
        | null;
      if (!response.ok || !payload) {
        throw new Error(
          payload?.error ?? `Request failed (${response.status}).`,
        );
      }
      setRegisterResult(payload);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Could not register the callback URLs.",
      );
    } finally {
      setRegistering(false);
    }
  }

  async function handleWizardSave(result: ConnectMpesaResult) {
    if (!operatorId) {
      throw new Error(
        "Sign in with Supabase configured to save payment methods.",
      );
    }
    const supabase = createClient();
    const { data, error: insertError } = await supabase
      .from("payment_methods")
      .insert({
        operator_id: operatorId,
        kind: result.kind,
        paybill_number:
          result.kind === "paybill" ? result.paybillNumber : null,
        paybill_account_rule:
          result.kind === "paybill" ? result.accountRule : null,
        till_number: result.kind === "till" ? result.tillNumber : null,
        store_shortcode:
          result.kind === "till" ? result.storeShortcode : null,
        daraja_consumer_key: result.darajaConsumerKey || null,
        daraja_consumer_secret: result.darajaConsumerSecret || null,
        daraja_passkey: result.darajaPasskey || null,
        is_active: true,
        is_default: methods.length === 0,
      })
      .select("*")
      .single();
    if (insertError) throw new Error(insertError.message);
    setMethods((previous) => [...previous, data]);
    setWizardOpen(false);
    setNotice(
      result.darajaConsumerKey
        ? "M-Pesa connected. Daraja credentials saved."
        : "M-Pesa saved. Daraja setup is pending - finish it anytime.",
    );
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!operatorId) {
      setError("Sign in with Supabase configured to manage payment methods.");
      return;
    }
    setSaving(true);
    setError(null);
    setNotice(null);

    try {
      const supabase = createClient();
      const payload = {
        operator_id: operatorId,
        kind: form.kind,
        paybill_number:
          form.kind === "paybill" ? form.paybillNumber.trim() : null,
        paybill_account_rule:
          form.kind === "paybill" ? form.accountRule : null,
        till_number: form.kind === "till" ? form.tillNumber.trim() : null,
        store_shortcode:
          form.kind === "till" ? form.storeShortcode.trim() : null,
        daraja_consumer_key: form.darajaConsumerKey.trim() || null,
        daraja_consumer_secret: form.darajaConsumerSecret.trim() || null,
        daraja_passkey: form.darajaPasskey.trim() || null,
        is_active: form.isActive,
        is_default: form.isDefault,
      };

      if (form.isDefault) {
        const { error: clearError } = await supabase
          .from("payment_methods")
          .update({ is_default: false })
          .eq("operator_id", operatorId);
        if (clearError) throw new Error(clearError.message);
      }

      if (form.id) {
        const { data, error: updateError } = await supabase
          .from("payment_methods")
          .update(payload)
          .eq("id", form.id)
          .select("*")
          .single();
        if (updateError) throw new Error(updateError.message);
        setMethods((previous) =>
          previous.map((method) =>
            method.id === data.id
              ? data
              : form.isDefault
                ? { ...method, is_default: false }
                : method,
          ),
        );
        setNotice("Payment method updated.");
      } else {
        const { data, error: insertError } = await supabase
          .from("payment_methods")
          .insert(payload)
          .select("*")
          .single();
        if (insertError) throw new Error(insertError.message);
        setMethods((previous) =>
          form.isDefault
            ? [
                ...previous.map((method) => ({
                  ...method,
                  is_default: false,
                })),
                data,
              ]
            : [...previous, data],
        );
        setNotice("Payment method added.");
      }
      setForm(emptyForm);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Could not save the payment method.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function toggleActive(method: PaymentMethodRow) {
    setError(null);
    try {
      const supabase = createClient();
      const { data, error: updateError } = await supabase
        .from("payment_methods")
        .update({ is_active: !method.is_active })
        .eq("id", method.id)
        .select("*")
        .single();
      if (updateError) throw new Error(updateError.message);
      setMethods((previous) =>
        previous.map((item) => (item.id === data.id ? data : item)),
      );
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Could not update the method.",
      );
    }
  }

  async function makeDefault(method: PaymentMethodRow) {
    setError(null);
    try {
      const supabase = createClient();
      const { error: clearError } = await supabase
        .from("payment_methods")
        .update({ is_default: false })
        .eq("operator_id", method.operator_id);
      if (clearError) throw new Error(clearError.message);
      const { error: setError } = await supabase
        .from("payment_methods")
        .update({ is_default: true })
        .eq("id", method.id);
      if (setError) throw new Error(setError.message);
      setMethods((previous) =>
        previous.map((item) => ({
          ...item,
          is_default: item.id === method.id,
        })),
      );
      setNotice(`${methodLabel(method)} is now the default method.`);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Could not set the default method.",
      );
    }
  }

  return (
    <SectionCard
      title="M-Pesa payment methods"
      description="Where parents send school transport payments."
      icon={CreditCard}
    >
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Badge
              tone={
                darajaStatus === "connected"
                  ? "paid"
                  : darajaStatus === "pending"
                    ? "due"
                    : "neutral"
              }
            >
              {darajaStatus === "connected"
                ? "Connected"
                : darajaStatus === "pending"
                  ? "Pending Daraja"
                  : "Not connected"}
            </Badge>
            <span className="text-xs text-muted">Daraja API status</span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                if (!darajaMethod) {
                  setError(
                    "Add Daraja consumer key and secret to an active payment method first (Connect M-Pesa or Edit).",
                  );
                  return;
                }
                void handleRegisterCallbacks();
              }}
              disabled={!operatorId || registering}
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              {registering
                ? "Registering..."
                : "Register URLs with Daraja"}
            </Button>
            <Button
              size="sm"
              onClick={() => setWizardOpen(true)}
              disabled={!operatorId}
            >
              <Plus className="h-3.5 w-3.5" />
              Connect M-Pesa
            </Button>
          </div>
        </div>

        {operatorId && !darajaMethod ? (
          <p className="text-[11px] leading-5 text-muted">
            Registering callback URLs needs an active payment method with a
            Daraja consumer key and secret. Add them with Connect M-Pesa or by
            editing a method.
          </p>
        ) : null}

        {registerResult ? (
          <div
            className={`rounded-md border px-3 py-2 text-xs ${
              registerResult.ok
                ? "border-paid/20 bg-paid/5"
                : "border-due/20 bg-due/5"
            }`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="font-medium text-foreground">
                Daraja registration · {registerResult.environment} · shortcode{" "}
                {registerResult.shortcode}
              </p>
              <Badge tone={registerResult.ok ? "paid" : "due"}>
                {registerResult.ok ? "Response received" : "Check response"}
              </Badge>
            </div>
            {registerResult.response ? (
              <pre className="mt-2 max-h-40 overflow-auto rounded bg-background p-2 text-[11px] text-muted">
                {JSON.stringify(registerResult.response, null, 2)}
              </pre>
            ) : null}
            {registerResult.error ? (
              <p className="mt-1 text-overdue">{registerResult.error}</p>
            ) : null}
            <p className="mt-1 font-mono text-[10px] break-all text-muted">
              {registerResult.endpoint} · {registerResult.confirmationUrl}
            </p>
          </div>
        ) : null}

        {error ? (
          <div className="flex items-start justify-between gap-3 rounded-md border border-overdue/20 bg-overdue/5 px-3 py-2 text-xs text-overdue">
            <span>{error}</span>
            <button
              type="button"
              onClick={() => setError(null)}
              aria-label="Dismiss error"
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded hover:bg-overdue/10"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : null}
        {notice ? (
          <div className="flex items-start justify-between gap-3 rounded-md border border-paid/20 bg-paid/5 px-3 py-2 text-xs text-paid">
            <span>{notice}</span>
            <button
              type="button"
              onClick={() => setNotice(null)}
              aria-label="Dismiss message"
              className="flex h-6 w-6 shrink-0 items-center justify-center rounded hover:bg-paid/10"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
        ) : null}

        <div className="space-y-3">
          {loading ? (
            <div className="space-y-2" aria-busy="true" aria-label="Loading...">
              <SkeletonBlock className="h-14 w-full" />
              <SkeletonBlock className="h-14 w-full" />
            </div>
          ) : null}
          {!loading && methods.length === 0 ? (
            <p className="rounded-md border border-dashed border-line px-3 py-4 text-center text-xs text-muted">
              No payment methods yet. Add a Paybill or Till below.
            </p>
          ) : null}
          {methods.map((method) => (
            <article key={method.id} className="rounded-md border border-line p-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div className="flex items-start gap-2.5">
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-paid/10 text-paid">
                    {method.kind === "paybill" ? (
                      <CreditCard className="h-4 w-4" aria-hidden="true" />
                    ) : (
                      <Smartphone className="h-4 w-4" aria-hidden="true" />
                    )}
                  </span>
                  <div>
                    <p className="text-sm font-medium text-foreground">
                      {method.kind === "paybill"
                        ? "M-Pesa Paybill"
                        : "M-Pesa Buy Goods (Till)"}
                    </p>
                    <p className="text-xs text-muted">
                      {method.kind === "paybill"
                        ? `Paybill ${method.paybill_number ?? ""} · Account: ${
                            method.paybill_account_rule === "parent_phone"
                              ? "Parent phone"
                              : "Child code"
                          }`
                        : `Till ${method.till_number ?? ""} · Store ${
                            method.store_shortcode ?? ""
                          }`}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {method.is_default ? (
                    <Badge tone="paid">
                      <Star className="h-3 w-3" />
                      Default
                    </Badge>
                  ) : null}
                  <Badge tone={method.is_active ? "info" : "neutral"}>
                    {method.is_active ? "Active" : "Inactive"}
                  </Badge>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => setForm(toForm(method))}
                >
                  <Pencil className="h-3.5 w-3.5" />
                  Edit
                </Button>
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => void toggleActive(method)}
                >
                  <Power className="h-3.5 w-3.5" />
                  {method.is_active ? "Deactivate" : "Activate"}
                </Button>
                {!method.is_default ? (
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => void makeDefault(method)}
                  >
                    <Star className="h-3.5 w-3.5" />
                    Set default
                  </Button>
                ) : null}
              </div>
            </article>
          ))}
        </div>

        <form
          onSubmit={handleSubmit}
          className="space-y-3 rounded-md border border-line bg-background/40 p-3"
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-semibold tracking-wide text-muted uppercase">
              {form.id ? "Edit method" : "Add a method"}
            </h3>
            {form.id ? (
              <button
                type="button"
                onClick={() => setForm(emptyForm)}
                className="flex h-8 items-center gap-1 rounded-md px-2 text-xs text-muted hover:bg-background hover:text-foreground"
              >
                <X className="h-3.5 w-3.5" />
                Cancel
              </button>
            ) : null}
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            <Field label="Type" htmlFor="method-kind">
              <Select
                id="method-kind"
                value={form.kind}
                onChange={(event) =>
                  updateForm("kind", event.target.value as PaymentMethodKind)
                }
              >
                <option value="paybill">M-Pesa Paybill</option>
                <option value="till">M-Pesa Till (Buy Goods)</option>
              </Select>
            </Field>

            {form.kind === "paybill" ? (
              <>
                <Field label="Paybill number" htmlFor="method-paybill">
                  <Input
                    id="method-paybill"
                    inputMode="numeric"
                    value={form.paybillNumber}
                    onChange={(event) =>
                      updateForm("paybillNumber", event.target.value)
                    }
                    placeholder="e.g. 4163029"
                    required
                  />
                </Field>
                <Field label="Account number rule" htmlFor="method-rule">
                  <Select
                    id="method-rule"
                    value={form.accountRule}
                    onChange={(event) =>
                      updateForm(
                        "accountRule",
                        event.target.value as PaybillAccountRule,
                      )
                    }
                  >
                    <option value="child_code">Child code</option>
                    <option value="parent_phone">Parent phone</option>
                  </Select>
                </Field>
              </>
            ) : (
              <>
                <Field label="Till number" htmlFor="method-till">
                  <Input
                    id="method-till"
                    inputMode="numeric"
                    value={form.tillNumber}
                    onChange={(event) =>
                      updateForm("tillNumber", event.target.value)
                    }
                    placeholder="e.g. 5247812"
                    required
                  />
                </Field>
                <Field
                  label="Store shortcode"
                  htmlFor="method-store"
                  hint="Head-office/store number used at Daraja Go Live."
                >
                  <Input
                    id="method-store"
                    inputMode="numeric"
                    value={form.storeShortcode}
                    onChange={(event) =>
                      updateForm("storeShortcode", event.target.value)
                    }
                    placeholder="e.g. 743210"
                    required
                  />
                </Field>
              </>
            )}

            <Field
              label="Daraja consumer key"
              htmlFor="method-consumer-key"
              hint="Optional - only needed for STK push."
            >
              <Input
                id="method-consumer-key"
                value={form.darajaConsumerKey}
                onChange={(event) =>
                  updateForm("darajaConsumerKey", event.target.value)
                }
              />
            </Field>
            <Field label="Daraja consumer secret" htmlFor="method-consumer-secret">
              <Input
                id="method-consumer-secret"
                type="password"
                value={form.darajaConsumerSecret}
                onChange={(event) =>
                  updateForm("darajaConsumerSecret", event.target.value)
                }
              />
            </Field>
            <Field label="Daraja passkey" htmlFor="method-passkey">
              <Input
                id="method-passkey"
                type="password"
                value={form.darajaPasskey}
                onChange={(event) =>
                  updateForm("darajaPasskey", event.target.value)
                }
              />
            </Field>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <label className="flex items-center gap-2 text-xs font-medium text-foreground">
              <input
                type="checkbox"
                checked={form.isActive}
                onChange={(event) =>
                  updateForm("isActive", event.target.checked)
                }
                className="h-4 w-4 rounded border-line accent-paid"
              />
              Active
            </label>
            <label className="flex items-center gap-2 text-xs font-medium text-foreground">
              <input
                type="checkbox"
                checked={form.isDefault}
                onChange={(event) =>
                  updateForm("isDefault", event.target.checked)
                }
                className="h-4 w-4 rounded border-line accent-paid"
              />
              Default collection method
            </label>
          </div>

          <div className="rounded-md border border-line bg-card p-3">
            <p className="text-[11px] font-medium tracking-wide text-muted uppercase">
              SMS preview
            </p>
            <p className="mt-1.5 text-xs leading-5 text-foreground">
              {smsInstructions(form)}
            </p>
            <p className="mt-1 text-[11px] text-muted">
              Inserted into automated reminders and receipts.
            </p>
          </div>

          <div className="flex justify-end">
            <Button type="submit" disabled={saving || !operatorId}>
              <Plus className="h-4 w-4" />
              {saving ? "Saving..." : form.id ? "Save changes" : "Add method"}
            </Button>
          </div>
        </form>

        {wizardOpen ? (
          <ConnectMpesaWizard
            appOrigin={appOrigin}
            onClose={() => setWizardOpen(false)}
            onSave={handleWizardSave}
          />
        ) : null}
      </div>
    </SectionCard>
  );
}
