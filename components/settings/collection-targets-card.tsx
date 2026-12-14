"use client";

import { useState, type FormEvent } from "react";
import { Save, Target } from "lucide-react";
import type { OperatorRow } from "@/types/database";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { SectionCard } from "@/components/ui/section-card";

export function CollectionTargetsCard({
  operator,
  onSaved,
}: {
  operator: OperatorRow;
  onSaved: (message: string) => void;
}) {
  const [monthly, setMonthly] = useState(String(operator.expected_monthly_kes));
  const [termly, setTermly] = useState(String(operator.expected_termly_kes));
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
          expected_monthly_kes: Number(monthly) || 0,
          expected_termly_kes: Number(termly) || 0,
        })
        .eq("id", operator.id);
      if (updateError) throw new Error(updateError.message);
      onSaved("Collection targets saved.");
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Could not save the targets.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <SectionCard
      title="Collection targets"
      description="The expected amount to collect this month and this term."
      icon={Target}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error ? (
          <p className="rounded-md border border-overdue/20 bg-overdue/5 px-3 py-2 text-xs text-overdue">
            {error}
          </p>
        ) : null}
        <div className="grid gap-4 md:grid-cols-2">
          <Field
            label="Expected this month (KES)"
            htmlFor="target-monthly"
            hint="Shown on the Home summary cards."
          >
            <Input
              id="target-monthly"
              type="number"
              min={0}
              step={100}
              value={monthly}
              onChange={(event) => setMonthly(event.target.value)}
            />
          </Field>
          <Field
            label="Expected this term (KES)"
            htmlFor="target-termly"
            hint="Usually three months of fees."
          >
            <Input
              id="target-termly"
              type="number"
              min={0}
              step={100}
              value={termly}
              onChange={(event) => setTermly(event.target.value)}
            />
          </Field>
        </div>
        <p className="text-xs leading-5 text-muted">
          Collected and overdue amounts are calculated automatically from
          recorded payments - you only set the expected totals.
        </p>
        <div className="flex justify-end">
          <Button type="submit" disabled={saving}>
            <Save className="h-4 w-4" />
            {saving ? "Saving..." : "Save targets"}
          </Button>
        </div>
      </form>
    </SectionCard>
  );
}
