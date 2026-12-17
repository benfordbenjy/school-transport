"use client";

import { useEffect, useState, type FormEvent } from "react";
import { BellRing, Save } from "lucide-react";
import type { ReminderTrigger } from "@/types/database";
import {
  DEFAULT_REMINDER_TEMPLATES,
  REMINDER_PLACEHOLDERS,
  REMINDER_TRIGGERS,
} from "@/lib/reminder-templates";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import { useAutoDismiss } from "@/lib/use-auto-dismiss";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/field";
import { SkeletonBlock } from "@/components/ui/skeleton";
import { SectionCard } from "@/components/ui/section-card";

interface RuleState {
  enabled: boolean;
  template: string;
}

type RuleMap = Record<ReminderTrigger, RuleState>;

function defaultRules(): RuleMap {
  return {
    five_days_before: {
      enabled: true,
      template: DEFAULT_REMINDER_TEMPLATES.five_days_before,
    },
    on_due_date: {
      enabled: true,
      template: DEFAULT_REMINDER_TEMPLATES.on_due_date,
    },
    three_days_overdue: {
      enabled: true,
      template: DEFAULT_REMINDER_TEMPLATES.three_days_overdue,
    },
    seven_days_overdue: {
      enabled: true,
      template: DEFAULT_REMINDER_TEMPLATES.seven_days_overdue,
    },
  };
}

function RuleToggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label: string;
}) {
  return (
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
  );
}

export function ReminderRulesCard({ operatorId }: { operatorId: string }) {
  const [rules, setRules] = useState<RuleMap>(defaultRules);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useAutoDismiss(notice, () => setNotice(null));

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const supabase = createClient();
        const { data, error: loadError } = await supabase
          .from("reminder_rules")
          .select("*")
          .eq("operator_id", operatorId);
        if (loadError) throw new Error(loadError.message);
        if (!cancelled) {
          const next = defaultRules();
          for (const rule of data ?? []) {
            next[rule.trigger_type] = {
              enabled: rule.enabled,
              template:
                rule.template ||
                DEFAULT_REMINDER_TEMPLATES[rule.trigger_type],
            };
          }
          setRules(next);
        }
      } catch (cause) {
        if (!cancelled) {
          setError(
            cause instanceof Error
              ? cause.message
              : "Could not load reminder rules.",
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
  }, [operatorId]);

  function updateRule(trigger: ReminderTrigger, patch: Partial<RuleState>) {
    setRules((previous) => ({
      ...previous,
      [trigger]: { ...previous[trigger], ...patch },
    }));
  }

  async function handleSave(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    setNotice(null);
    try {
      const supabase = createClient();
      const rows = REMINDER_TRIGGERS.map((config) => ({
        operator_id: operatorId,
        trigger_type: config.trigger,
        enabled: rules[config.trigger].enabled,
        template:
          rules[config.trigger].template.trim() ||
          DEFAULT_REMINDER_TEMPLATES[config.trigger],
      }));
      const { error: saveError } = await supabase
        .from("reminder_rules")
        .upsert(rows, { onConflict: "operator_id,trigger_type" });
      if (saveError) throw new Error(saveError.message);
      setNotice("Reminder rules saved.");
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Could not save reminder rules.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <SectionCard
      title="Automatic reminders"
      description="Triggers and SMS templates for overdue fees."
      icon={BellRing}
    >
      <form onSubmit={handleSave} className="space-y-4">
        {error ? (
          <p className="rounded-md border border-overdue/20 bg-overdue/5 px-3 py-2 text-xs text-overdue">
            {error}
          </p>
        ) : null}
        {notice ? (
          <p className="rounded-md border border-paid/20 bg-paid/5 px-3 py-2 text-xs text-paid">
            {notice}
          </p>
        ) : null}

        {loading ? (
          <div className="space-y-2" aria-busy="true" aria-label="Loading...">
            {[0, 1, 2, 3].map((index) => (
              <SkeletonBlock key={index} className="h-24 w-full" />
            ))}
          </div>
        ) : (
          REMINDER_TRIGGERS.map((config) => (
            <div
              key={config.trigger}
              className="rounded-md border border-line p-3"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-medium text-foreground">
                    {config.label}
                  </p>
                  <p className="text-xs text-muted">{config.description}</p>
                </div>
                <RuleToggle
                  label={config.label}
                  checked={rules[config.trigger].enabled}
                  onChange={(checked) =>
                    updateRule(config.trigger, { enabled: checked })
                  }
                />
              </div>
              <Textarea
                className="mt-2"
                rows={3}
                value={rules[config.trigger].template}
                onChange={(event) =>
                  updateRule(config.trigger, { template: event.target.value })
                }
                aria-label={`${config.label} SMS template`}
                disabled={!rules[config.trigger].enabled}
              />
            </div>
          ))
        )}

        <p className="text-xs leading-5 text-muted">
          Placeholders: {REMINDER_PLACEHOLDERS.join(", ")}
        </p>

        <div className="flex justify-end">
          <Button type="submit" disabled={saving || loading}>
            <Save className="h-4 w-4" />
            {saving ? "Saving..." : "Save reminder rules"}
          </Button>
        </div>
      </form>
    </SectionCard>
  );
}
