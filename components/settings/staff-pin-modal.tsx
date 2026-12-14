"use client";

import { useState, type FormEvent } from "react";
import { LockKeyhole, Trash2 } from "lucide-react";
import type { RouteRow } from "@/types/database";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";

export function StaffPinModal({
  route,
  onClose,
  onSaved,
}: {
  route: RouteRow;
  onClose: () => void;
  onSaved: (message: string) => Promise<void>;
}) {
  const [pin, setPin] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function savePin(nextPin: string | null) {
    setSaving(true);
    setError(null);
    try {
      const response = await fetch("/api/routes/pin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ routeId: route.id, pin: nextPin }),
      });
      const payload = (await response.json().catch(() => null)) as {
        error?: string;
      } | null;
      if (!response.ok) {
        throw new Error(
          payload?.error ?? `Request failed (${response.status}).`,
        );
      }
      await onSaved(
        nextPin
          ? `Staff PIN saved for ${route.name}.`
          : `Staff PIN removed for ${route.name}.`,
      );
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Could not save the PIN.",
      );
    } finally {
      setSaving(false);
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void savePin(pin);
  }

  return (
    <Modal
      open
      onClose={onClose}
      title="Route staff PIN"
      description={`${route.name}${route.van_registration ? ` · ${route.van_registration}` : ""}`}
    >
      <div className="space-y-4">
        <div className="flex items-center gap-2">
          <Badge tone={route.staff_pin_hash ? "paid" : "neutral"}>
            {route.staff_pin_hash ? "PIN is set" : "No PIN set"}
          </Badge>
          <span className="text-xs text-muted">
            Drivers and matrons use it to open the pickup checklist.
          </span>
        </div>

        {error ? (
          <p className="rounded-md border border-overdue/20 bg-overdue/5 px-3 py-2 text-xs text-overdue">
            {error}
          </p>
        ) : null}

        <form onSubmit={handleSubmit} className="space-y-3">
          <Field
            label="4-digit PIN"
            htmlFor="staff-pin"
            hint="Only digits, e.g. 4821."
          >
            <Input
              id="staff-pin"
              value={pin}
              onChange={(event) =>
                setPin(event.target.value.replace(/\D/g, "").slice(0, 4))
              }
              inputMode="numeric"
              maxLength={4}
              placeholder="••••"
              className="text-center text-lg tracking-[0.5em]"
            />
          </Field>
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button variant="secondary" onClick={onClose} disabled={saving}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving || pin.length !== 4}>
              <LockKeyhole className="h-4 w-4" />
              {saving ? "Saving..." : "Save PIN"}
            </Button>
          </div>
        </form>

        {route.staff_pin_hash ? (
          <div className="border-t border-line pt-3">
            <Button
              variant="danger"
              size="sm"
              onClick={() => void savePin(null)}
              disabled={saving}
            >
              <Trash2 className="h-3.5 w-3.5" />
              Remove PIN
            </Button>
          </div>
        ) : null}

        <p className="text-xs leading-5 text-muted">
          Share the pickup link only with your driver or matron. Without a PIN,
          anyone with the link can open the checklist.
        </p>
      </div>
    </Modal>
  );
}
