"use client";

import { useState, type FormEvent } from "react";
import type { ChildRecord } from "@/types";
import type { BillingCycle, ParentRow, RouteRow } from "@/types/database";
import { normalizeKenyanPhone } from "@/lib/phone";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";

interface ChildFormState {
  parentId: string;
  parentName: string;
  parentPhone: string;
  childName: string;
  schoolName: string;
  grade: string;
  routeId: string;
  pickupPoint: string;
  fee: string;
  billingCycle: BillingCycle | "";
  nextDueDate: string;
  paymentCode: string;
}

function initialState(
  child: ChildRecord | null,
  nextCode: string,
): ChildFormState {
  if (!child) {
    return {
      parentId: "",
      parentName: "",
      parentPhone: "",
      childName: "",
      schoolName: "",
      grade: "",
      routeId: "",
      pickupPoint: "",
      fee: "",
      billingCycle: "",
      nextDueDate: "",
      paymentCode: nextCode,
    };
  }
  return {
    parentId: child.parent.id,
    parentName: child.parent.fullName,
    parentPhone: child.parent.phone,
    childName: child.fullName,
    schoolName: child.schoolName,
    grade: child.grade ?? "",
    routeId: child.routeId ?? "",
    pickupPoint: child.pickupPoint ?? "",
    fee: String(child.monthlyFeeKes),
    billingCycle: child.billingCycle,
    nextDueDate: child.nextDueDate ?? "",
    paymentCode: child.paymentCode ?? nextCode,
  };
}

export function ChildModal({
  child,
  routes,
  parents,
  nextCode,
  onClose,
  onSave,
}: {
  child: ChildRecord | null;
  routes: RouteRow[];
  parents: ParentRow[];
  nextCode: string;
  onClose: () => void;
  onSave: (record: ChildRecord) => Promise<void>;
}) {
  const [form, setForm] = useState<ChildFormState>(() =>
    initialState(child, nextCode),
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function update<K extends keyof ChildFormState>(
    key: K,
    value: ChildFormState[K],
  ) {
    setForm((previous) => ({ ...previous, [key]: value }));
  }

  function handleParentChange(value: string) {
    if (value === "__new__") {
      setForm((previous) => ({
        ...previous,
        parentId: "",
        parentName: "",
        parentPhone: "",
      }));
      return;
    }
    const parent = parents.find((item) => item.id === value);
    setForm((previous) => ({
      ...previous,
      parentId: value,
      parentName: parent?.full_name ?? "",
      parentPhone: parent?.phone ?? "",
    }));
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const feeKes = Number(form.fee);
    if (!form.billingCycle) {
      setError("Select a billing cycle (Monthly or Termly) before saving.");
      return;
    }
    if (!Number.isFinite(feeKes) || feeKes <= 0) {
      setError("Enter the transport fee.");
      return;
    }
    const billingCycle = form.billingCycle;
    setSaving(true);
    setError(null);

    try {
      const parentPhone = normalizeKenyanPhone(form.parentPhone);
      const route = routes.find((item) => item.id === form.routeId);
      const now = new Date().toISOString();
      const parentId = form.parentId || `par_${Date.now()}`;

      await onSave({
        id: child?.id ?? `child_${Date.now()}`,
        operatorId: child?.operatorId ?? "pending",
        parentId,
        fullName: form.childName.trim(),
        schoolName: form.schoolName.trim(),
        grade: form.grade.trim() || null,
        routeId: form.routeId || null,
        pickupPoint: form.pickupPoint.trim() || null,
        monthlyFeeKes: feeKes,
        paymentCode: form.paymentCode,
        billingCycle,
        nextDueDate: form.nextDueDate || null,
        active: child?.active ?? true,
        createdAt: child?.createdAt ?? now,
        updatedAt: now,
        parent: {
          id: parentId,
          operatorId: child?.operatorId ?? "pending",
          fullName: form.parentName.trim(),
          phone: parentPhone,
          email: child?.parent.email ?? null,
          notes: child?.parent.notes ?? null,
          createdAt: child?.parent.createdAt ?? now,
          updatedAt: now,
        },
        routeName: route?.name ?? null,
        vanRegistration: route?.van_registration ?? null,
        paymentStatus: child?.paymentStatus ?? "due_soon",
        balanceKes: child?.balanceKes ?? Number(form.fee),
      });
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Could not save the child.",
      );
    } finally {
      setSaving(false);
    }
  }

  const selectedParent = parents.find((item) => item.id === form.parentId);

  return (
    <Modal
      open
      onClose={onClose}
      title={child ? "Edit child & parent" : "Register a child"}
      description={
        child
          ? "Update the child's details or their parent's contact."
          : "Add a child and link them to a parent contact."
      }
    >
      {error ? (
        <p className="mb-4 rounded-md border border-overdue/20 bg-overdue/5 px-3 py-2 text-xs text-overdue">
          {error}
        </p>
      ) : null}
      <form onSubmit={handleSubmit} className="space-y-4">
        <fieldset className="space-y-3">
          <legend className="text-xs font-semibold tracking-wide text-muted uppercase">
            Parent / guardian
          </legend>
          <Field label="Parent contact" htmlFor="child-parent-select">
            <Select
              id="child-parent-select"
              value={form.parentId || "__new__"}
              onChange={(event) => handleParentChange(event.target.value)}
            >
              <option value="__new__">+ New parent contact</option>
              {parents.map((parent) => (
                <option key={parent.id} value={parent.id}>
                  {parent.full_name} · {parent.phone}
                </option>
              ))}
            </Select>
          </Field>
          {selectedParent ? (
            <p className="rounded-md bg-background px-3 py-2 text-xs text-muted">
              Sibling linking: this child will share the parent contact{" "}
              <span className="font-medium text-foreground">
                {selectedParent.full_name}
              </span>{" "}
              ({selectedParent.phone}).
            </p>
          ) : null}
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Parent full name" htmlFor="child-parent-name">
              <Input
                id="child-parent-name"
                value={form.parentName}
                onChange={(event) => update("parentName", event.target.value)}
                placeholder="e.g. Wanjiku Kamau"
                required
              />
            </Field>
            <Field
              label="Parent phone"
              htmlFor="child-parent-phone"
              hint="2547... or 2541... (07... also accepted)."
            >
              <Input
                id="child-parent-phone"
                type="tel"
                value={form.parentPhone}
                onChange={(event) => update("parentPhone", event.target.value)}
                placeholder="e.g. 254712345678"
                required
              />
            </Field>
          </div>
        </fieldset>

        <fieldset className="space-y-3 border-t border-line pt-4">
          <legend className="text-xs font-semibold tracking-wide text-muted uppercase">
            Child details
          </legend>
          <div className="grid gap-4 md:grid-cols-2">
            <Field label="Child full name" htmlFor="child-name">
              <Input
                id="child-name"
                value={form.childName}
                onChange={(event) => update("childName", event.target.value)}
                placeholder="e.g. Zawadi Kamau"
                required
              />
            </Field>
            <Field label="School" htmlFor="child-school">
              <Input
                id="child-school"
                value={form.schoolName}
                onChange={(event) => update("schoolName", event.target.value)}
                placeholder="e.g. Riverside Primary School"
                required
              />
            </Field>
            <Field label="Grade / class" htmlFor="child-grade">
              <Input
                id="child-grade"
                value={form.grade}
                onChange={(event) => update("grade", event.target.value)}
                placeholder="e.g. Grade 4"
              />
            </Field>
            <Field label="Assigned route" htmlFor="child-route">
              <Select
                id="child-route"
                value={form.routeId}
                onChange={(event) => update("routeId", event.target.value)}
              >
                <option value="">No route yet</option>
                {routes.map((route) => (
                  <option key={route.id} value={route.id}>
                    {route.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="Pickup point" htmlFor="child-pickup">
              <Input
                id="child-pickup"
                value={form.pickupPoint}
                onChange={(event) =>
                  update("pickupPoint", event.target.value)
                }
                placeholder="e.g. Westlands Shell"
              />
            </Field>
            <Field
              label="Child payment code"
              htmlFor="child-payment-code"
              hint="Auto-generated for Paybill account matching."
            >
              <Input
                id="child-payment-code"
                value={form.paymentCode}
                readOnly
                className="bg-background font-mono"
              />
            </Field>
            <Field label="Transport fee (KES)" htmlFor="child-fee">
              <Input
                id="child-fee"
              type="number"
              min={1}
              step={1}
                value={form.fee}
                onChange={(event) => update("fee", event.target.value)}
                placeholder="e.g. 6500"
                required
              />
            </Field>
            <Field label="Billing cycle" htmlFor="child-billing">
              <Select
                id="child-billing"
                value={form.billingCycle}
                onChange={(event) =>
                  update(
                    "billingCycle",
                    event.target.value as BillingCycle | "",
                  )
                }
                required
              >
                <option value="" disabled>
                  Select billing cycle
                </option>
                <option value="monthly">Monthly</option>
                <option value="termly">Termly</option>
              </Select>
            </Field>
            <Field label="Next due date" htmlFor="child-due-date">
              <Input
                id="child-due-date"
                type="date"
                value={form.nextDueDate}
                onChange={(event) =>
                  update("nextDueDate", event.target.value)
                }
              />
            </Field>
          </div>
        </fieldset>

        <div className="flex flex-col-reverse gap-2 border-t border-line pt-4 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" disabled={saving}>
            {saving ? "Saving..." : child ? "Save changes" : "Register child"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
