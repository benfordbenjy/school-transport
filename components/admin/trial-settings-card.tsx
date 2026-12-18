"use client";

import { useEffect, useState, type FormEvent } from "react";
import { CalendarClock, Save } from "lucide-react";
import { useAutoDismiss } from "@/lib/use-auto-dismiss";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";

export function TrialSettingsCard() {
  const [trialDays, setTrialDays] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useAutoDismiss(notice, () => setNotice(null));

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const response = await fetch("/api/admin/settings");
        const payload = (await response.json().catch(() => null)) as {
          trialDays?: number;
          error?: string;
        } | null;
        if (!response.ok || !payload) {
          throw new Error(payload?.error ?? "Could not load settings.");
        }
        if (!cancelled) setTrialDays(String(payload.trialDays ?? 30));
      } catch (cause) {
        if (!cancelled) {
          setError(
            cause instanceof Error
              ? cause.message
              : "Could not load settings.",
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

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const response = await fetch("/api/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ trialDays: Number(trialDays) }),
      });
      const payload = (await response.json().catch(() => null)) as {
        trialDays?: number;
        error?: string;
      } | null;
      if (!response.ok || !payload) {
        throw new Error(payload?.error ?? "Could not save settings.");
      }
      setTrialDays(String(payload.trialDays ?? trialDays));
      setNotice("Trial length saved. The landing page and new sign-ups use it.");
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Could not save settings.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-lg border border-line bg-card p-4"
    >
      <div className="flex items-center gap-2">
        <span className="flex h-8 w-8 items-center justify-center rounded-md bg-background text-muted">
          <CalendarClock className="h-4 w-4" aria-hidden="true" />
        </span>
        <div>
          <h2 className="text-sm font-semibold text-foreground">
            Trial length
          </h2>
          <p className="text-xs text-muted">
            Shown on the landing page and applied to new operator sign-ups.
          </p>
        </div>
      </div>

      {error ? (
        <p className="mt-3 rounded-md border border-overdue/20 bg-overdue/5 px-3 py-2 text-xs text-overdue">
          {error}
        </p>
      ) : null}
      {notice ? (
        <p className="mt-3 rounded-md border border-paid/20 bg-paid/5 px-3 py-2 text-xs text-paid">
          {notice}
        </p>
      ) : null}

      <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-end">
        <Field
          label="Free trial days"
          htmlFor="trial-length"
          className="flex-1"
        >
          {loading ? (
            <div className="skeleton h-11 w-full rounded-md" />
          ) : (
            <Input
              id="trial-length"
              type="number"
              min={1}
              max={365}
              step={1}
              value={trialDays}
              onChange={(event) => setTrialDays(event.target.value)}
              required
            />
          )}
        </Field>
        <Button type="submit" disabled={saving || loading}>
          <Save className="h-4 w-4" />
          {saving ? "Saving..." : "Save trial length"}
        </Button>
      </div>
    </form>
  );
}
