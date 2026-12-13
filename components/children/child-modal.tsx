"use client";

import { useState, type FormEvent } from "react";
import type { ChildRecord } from "@/types";
import { routes, vehicles } from "@/lib/dummy-data";
import { Button } from "@/components/ui/button";
import { Field, Input, Select } from "@/components/ui/field";
import { Modal } from "@/components/ui/modal";

interface ChildFormState {
  parentName: string;
  parentPhone: string;
  childName: string;
  schoolName: string;
  grade: string;
  routeId: string;
  pickupPoint: string;
  monthlyFee: string;
}

const emptyForm: ChildFormState = {
  parentName: "",
  parentPhone: "",
  childName: "",
  schoolName: "",
  grade: "",
  routeId: routes[0]?.id ?? "",
  pickupPoint: "",
  monthlyFee: "6500",
};

export function ChildModal({
  child,
  onClose,
  onSave,
}: {
  child: ChildRecord | null;
  onClose: () => void;
  onSave: (record: ChildRecord) => void;
}) {
  const [form, setForm] = useState<ChildFormState>(() =>
    child
      ? {
          parentName: child.parent.fullName,
          parentPhone: child.parent.phone,
          childName: child.fullName,
          schoolName: child.schoolName,
          grade: child.grade ?? "",
          routeId: child.routeId ?? routes[0]?.id ?? "",
          pickupPoint: child.pickupPoint ?? "",
          monthlyFee: String(child.monthlyFeeKes),
        }
      : emptyForm,
  );

  function update<K extends keyof ChildFormState>(
    key: K,
    value: ChildFormState[K],
  ) {
    setForm((previous) => ({ ...previous, [key]: value }));
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const route = routes.find((item) => item.id === form.routeId);
    const van = route?.vehicleId
      ? vehicles.find((item) => item.id === route.vehicleId)
      : undefined;
    const monthlyFeeKes = Number(form.monthlyFee);
    const now = new Date().toISOString();
    const parentId = child?.parent.id ?? `par_${Date.now()}`;

    onSave({
      id: child?.id ?? `child_${Date.now()}`,
      operatorId: child?.operatorId ?? "op_001",
      parentId,
      fullName: form.childName.trim(),
      schoolName: form.schoolName.trim(),
      grade: form.grade.trim() || null,
      routeId: form.routeId || null,
      pickupPoint: form.pickupPoint.trim() || null,
      monthlyFeeKes,
      active: child?.active ?? true,
      createdAt: child?.createdAt ?? now,
      updatedAt: now,
      parent: {
        id: parentId,
        operatorId: child?.operatorId ?? "op_001",
        fullName: form.parentName.trim(),
        phone: form.parentPhone.trim(),
        email: child?.parent.email ?? null,
        notes: child?.parent.notes ?? null,
        createdAt: child?.parent.createdAt ?? now,
        updatedAt: now,
      },
      routeName: route?.name ?? null,
      vanRegistration: van?.registration ?? null,
      paymentStatus: child?.paymentStatus ?? "due_soon",
      balanceKes: child?.balanceKes ?? monthlyFeeKes,
    });
  }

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
      <form onSubmit={handleSubmit} className="space-y-4">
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
          <Field label="Parent phone" htmlFor="child-parent-phone">
            <Input
              id="child-parent-phone"
              type="tel"
              value={form.parentPhone}
              onChange={(event) => update("parentPhone", event.target.value)}
              placeholder="+254 7XX XXX XXX"
              required
            />
          </Field>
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
          <Field label="Monthly fee (KES)" htmlFor="child-fee">
            <Input
              id="child-fee"
              type="number"
              min={0}
              step={100}
              value={form.monthlyFee}
              onChange={(event) => update("monthlyFee", event.target.value)}
              required
            />
          </Field>
          <Field label="Route / van" htmlFor="child-route">
            <Select
              id="child-route"
              value={form.routeId}
              onChange={(event) => update("routeId", event.target.value)}
            >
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
              onChange={(event) => update("pickupPoint", event.target.value)}
              placeholder="e.g. Westlands Shell"
            />
          </Field>
        </div>
        <div className="flex flex-col-reverse gap-2 border-t border-line pt-4 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit">
            {child ? "Save changes" : "Register child"}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
