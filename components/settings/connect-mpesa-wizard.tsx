"use client";

import { useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Copy,
  CreditCard,
  ExternalLink,
  KeyRound,
  Smartphone,
} from "lucide-react";
import type {
  PaybillAccountRule,
  PaymentMethodKind,
} from "@/types/database";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";

export interface ConnectMpesaResult {
  kind: PaymentMethodKind;
  paybillNumber: string;
  accountRule: PaybillAccountRule;
  tillNumber: string;
  storeShortcode: string;
  darajaConsumerKey: string;
  darajaConsumerSecret: string;
  darajaPasskey: string;
}

const stepLabels = ["Payment numbers", "Daraja API", "Review"];

export function ConnectMpesaWizard({
  appOrigin,
  onClose,
  onSave,
}: {
  appOrigin: string;
  onClose: () => void;
  onSave: (result: ConnectMpesaResult) => Promise<void>;
}) {
  const [step, setStep] = useState(1);
  const [kind, setKind] = useState<PaymentMethodKind>("paybill");
  const [paybillNumber, setPaybillNumber] = useState("");
  const [accountRule, setAccountRule] =
    useState<PaybillAccountRule>("child_code");
  const [tillNumber, setTillNumber] = useState("");
  const [storeShortcode, setStoreShortcode] = useState("");
  const [darajaConsumerKey, setDarajaConsumerKey] = useState("");
  const [darajaConsumerSecret, setDarajaConsumerSecret] = useState("");
  const [darajaPasskey, setDarajaPasskey] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);

  const stepOneValid =
    kind === "paybill"
      ? paybillNumber.trim().length >= 5
      : tillNumber.trim().length >= 4 && storeShortcode.trim().length >= 4;

  const hasDaraja = Boolean(
    darajaConsumerKey.trim() &&
      darajaConsumerSecret.trim() &&
      darajaPasskey.trim(),
  );

  async function persist(includeDaraja: boolean) {
    setSaving(true);
    setError(null);
    try {
      await onSave({
        kind,
        paybillNumber: kind === "paybill" ? paybillNumber.trim() : "",
        accountRule,
        tillNumber: kind === "till" ? tillNumber.trim() : "",
        storeShortcode: kind === "till" ? storeShortcode.trim() : "",
        darajaConsumerKey: includeDaraja ? darajaConsumerKey.trim() : "",
        darajaConsumerSecret: includeDaraja
          ? darajaConsumerSecret.trim()
          : "",
        darajaPasskey: includeDaraja ? darajaPasskey.trim() : "",
      });
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Could not save the M-Pesa setup.",
      );
    } finally {
      setSaving(false);
    }
  }

  async function copy(value: string) {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(value);
    } catch {
      setError("Could not copy. Select the URL and copy it manually.");
    }
  }

  const callbackUrls = [
    { label: "STK callback", url: `${appOrigin}/api/safaricom/stk-callback` },
    {
      label: "C2B confirmation",
      url: `${appOrigin}/api/safaricom/c2b-confirmation`,
    },
  ];

  return (
    <Modal
      open
      onClose={onClose}
      title="Connect M-Pesa"
      description="Collect fees into your Paybill or Till and get payment confirmations automatically."
    >
      <div className="space-y-4">
        <div>
          <div className="flex items-center gap-2">
            {[1, 2, 3].map((number) => (
              <span
                key={number}
                className={cn(
                  "h-1.5 flex-1 rounded-full",
                  number <= step ? "bg-paid" : "bg-line",
                )}
              />
            ))}
          </div>
          <p className="mt-2 text-xs text-muted">
            Step {step} of 3 · {stepLabels[step - 1]}
          </p>
        </div>

        {error ? (
          <p className="rounded-md border border-overdue/20 bg-overdue/5 px-3 py-2 text-xs text-overdue">
            {error}
          </p>
        ) : null}

        {step === 1 ? (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setKind("paybill")}
                className={cn(
                  "flex flex-col items-start gap-1 rounded-md border p-3 text-left",
                  kind === "paybill"
                    ? "border-paid bg-paid/5"
                    : "border-line bg-card hover:bg-background",
                )}
              >
                <CreditCard className="h-4 w-4 text-paid" />
                <span className="text-sm font-medium text-foreground">
                  Paybill
                </span>
                <span className="text-xs text-muted">
                  Account per child or parent
                </span>
              </button>
              <button
                type="button"
                onClick={() => setKind("till")}
                className={cn(
                  "flex flex-col items-start gap-1 rounded-md border p-3 text-left",
                  kind === "till"
                    ? "border-paid bg-paid/5"
                    : "border-line bg-card hover:bg-background",
                )}
              >
                <Smartphone className="h-4 w-4 text-paid" />
                <span className="text-sm font-medium text-foreground">
                  Till (Buy Goods)
                </span>
                <span className="text-xs text-muted">
                  Matched by parent phone
                </span>
              </button>
            </div>

            {kind === "paybill" ? (
              <div className="grid gap-4 md:grid-cols-2">
                <Field label="Paybill number" htmlFor="wizard-paybill">
                  <Input
                    id="wizard-paybill"
                    inputMode="numeric"
                    value={paybillNumber}
                    onChange={(event) => setPaybillNumber(event.target.value)}
                    placeholder="e.g. 4163029"
                    required
                  />
                </Field>
                <Field label="Account number rule" htmlFor="wizard-rule">
                  <Select
                    id="wizard-rule"
                    value={accountRule}
                    onChange={(event) =>
                      setAccountRule(
                        event.target.value as PaybillAccountRule,
                      )
                    }
                  >
                    <option value="child_code">Child code (CH-001)</option>
                    <option value="parent_phone">Parent phone</option>
                  </Select>
                </Field>
              </div>
            ) : (
              <div className="grid gap-4 md:grid-cols-2">
                <Field label="Till number" htmlFor="wizard-till">
                  <Input
                    id="wizard-till"
                    inputMode="numeric"
                    value={tillNumber}
                    onChange={(event) => setTillNumber(event.target.value)}
                    placeholder="e.g. 5247812"
                    required
                  />
                </Field>
                <Field
                  label="Store shortcode"
                  htmlFor="wizard-store"
                  hint="Reference only - the till number is used for M-Pesa."
                >
                  <Input
                    id="wizard-store"
                    inputMode="numeric"
                    value={storeShortcode}
                    onChange={(event) => setStoreShortcode(event.target.value)}
                    placeholder="e.g. 743210"
                    required
                  />
                </Field>
              </div>
            )}

            <div className="flex justify-end gap-2 border-t border-line pt-4">
              <Button variant="secondary" onClick={onClose}>
                Cancel
              </Button>
              <Button
                onClick={() => setStep(2)}
                disabled={!stepOneValid}
              >
                Next
                <ArrowRight className="h-4 w-4" />
              </Button>
            </div>
          </div>
        ) : null}

        {step === 2 ? (
          <div className="space-y-4">
            <div className="flex items-start gap-3 rounded-md border border-line bg-background/40 p-3">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md bg-paid/10 text-paid">
                <KeyRound className="h-4 w-4" />
              </span>
              <div className="text-xs leading-5 text-muted">
                <p className="font-medium text-foreground">
                  Daraja credentials (optional)
                </p>
                <p>
                  They let Safaricom send payment confirmations to this app
                  automatically. Create an app at{" "}
                  <a
                    href="https://developer.safaricom.co.ke"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 font-medium text-paid hover:underline"
                  >
                    developer.safaricom.co.ke
                    <ExternalLink className="h-3 w-3" />
                  </a>{" "}
                  and open your app to copy the key, secret and Lipa na M-Pesa
                  passkey.
                </p>
              </div>
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <Field label="Consumer key" htmlFor="wizard-consumer-key">
                <Input
                  id="wizard-consumer-key"
                  value={darajaConsumerKey}
                  onChange={(event) =>
                    setDarajaConsumerKey(event.target.value)
                  }
                  placeholder="Optional"
                />
              </Field>
              <Field label="Consumer secret" htmlFor="wizard-consumer-secret">
                <Input
                  id="wizard-consumer-secret"
                  type="password"
                  value={darajaConsumerSecret}
                  onChange={(event) =>
                    setDarajaConsumerSecret(event.target.value)
                  }
                  placeholder="Optional"
                />
              </Field>
              <Field
                label="Lipa na M-Pesa passkey"
                htmlFor="wizard-passkey"
                hint="Used for STK push."
              >
                <Input
                  id="wizard-passkey"
                  type="password"
                  value={darajaPasskey}
                  onChange={(event) => setDarajaPasskey(event.target.value)}
                  placeholder="Optional"
                />
              </Field>
            </div>

            <div className="flex flex-col-reverse gap-2 border-t border-line pt-4 sm:flex-row sm:justify-between">
              <Button variant="ghost" onClick={() => setStep(1)}>
                <ArrowLeft className="h-4 w-4" />
                Back
              </Button>
              <div className="flex flex-col gap-2 sm:flex-row">
                <Button
                  variant="secondary"
                  onClick={() => void persist(false)}
                  disabled={saving}
                >
                  Do it later
                </Button>
                <Button onClick={() => setStep(3)} disabled={saving}>
                  Next
                  <ArrowRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </div>
        ) : null}

        {step === 3 ? (
          <div className="space-y-4">
            <div className="rounded-md border border-line p-3 text-sm">
              <div className="flex items-center justify-between gap-2">
                <span className="font-medium text-foreground">
                  {kind === "paybill"
                    ? `Paybill ${paybillNumber}`
                    : `Till ${tillNumber}`}
                </span>
                <Badge tone={hasDaraja ? "paid" : "due"}>
                  {hasDaraja ? "Connected" : "Pending Daraja"}
                </Badge>
              </div>
              <p className="mt-1 text-xs text-muted">
                {kind === "paybill"
                  ? `Account: ${accountRule === "child_code" ? "child code" : "parent phone"}`
                  : `Store shortcode ${storeShortcode}`}
              </p>
            </div>

            <div className="space-y-2">
              <p className="text-xs font-medium text-muted uppercase">
                Callback URLs for Daraja
              </p>
              {callbackUrls.map((item) => (
                <div
                  key={item.url}
                  className="rounded-md border border-line px-3 py-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-medium text-foreground">
                      {item.label}
                    </p>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => void copy(item.url)}
                    >
                      <Copy className="h-3.5 w-3.5" />
                      {copied === item.url ? "Copied" : "Copy"}
                    </Button>
                  </div>
                  <p className="mt-1 font-mono text-[11px] break-all text-muted">
                    {item.url}
                  </p>
                </div>
              ))}
              <p className="text-xs leading-5 text-muted">
                Register them in Daraja with the callback secret appended.
              </p>
            </div>

            <div className="flex flex-col-reverse gap-2 border-t border-line pt-4 sm:flex-row sm:justify-between">
              <Button variant="ghost" onClick={() => setStep(2)}>
                <ArrowLeft className="h-4 w-4" />
                Back
              </Button>
              <Button onClick={() => void persist(true)} disabled={saving}>
                <Check className="h-4 w-4" />
                {saving ? "Saving..." : "Finish setup"}
              </Button>
            </div>
          </div>
        ) : null}
      </div>
    </Modal>
  );
}
