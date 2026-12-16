"use client";

import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import type { OperatorRow, SubscriptionPlanRow } from "@/types/database";
import { createClient } from "@/lib/supabase/client";
import { getCurrentOperator } from "@/lib/queries";

interface OperatorContextValue {
  operator: OperatorRow | null;
  plan: SubscriptionPlanRow | null;
  loading: boolean;
  error: string | null;
  refresh: () => void;
}

const OperatorContext = createContext<OperatorContextValue | null>(null);

export function OperatorProvider({ children }: { children: ReactNode }) {
  const [operator, setOperator] = useState<OperatorRow | null>(null);
  const [plan, setPlan] = useState<SubscriptionPlanRow | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const supabase = createClient();
        const row = await getCurrentOperator(supabase);
        let planRow: SubscriptionPlanRow | null = null;
        if (row.plan_id) {
          const { data } = await supabase
            .from("subscription_plans")
            .select("*")
            .eq("id", row.plan_id)
            .maybeSingle();
          planRow = data;
        }
        if (!cancelled) {
          setOperator(row);
          setPlan(planRow);
          setError(null);
        }
      } catch (cause) {
        if (!cancelled) {
          setError(
            cause instanceof Error
              ? cause.message
              : "Could not load your operator profile.",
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
  }, [version]);

  return (
    <OperatorContext.Provider
      value={{
        operator,
        plan,
        loading,
        error,
        refresh: () => setVersion((current) => current + 1),
      }}
    >
      {children}
    </OperatorContext.Provider>
  );
}

export function useOperator(): OperatorContextValue {
  const context = useContext(OperatorContext);
  if (!context) {
    throw new Error("useOperator must be used within an OperatorProvider.");
  }
  return context;
}
