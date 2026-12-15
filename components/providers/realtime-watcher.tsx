"use client";

import { useEffect } from "react";
import { createClient } from "@/lib/supabase/client";
import { notifyPaymentsChanged } from "@/lib/events";
import { useOperator } from "@/components/providers/operator-provider";

export function RealtimeWatcher() {
  const { operator } = useOperator();
  const operatorId = operator?.id ?? null;

  useEffect(() => {
    if (!operatorId) return;
    const supabase = createClient();
    const channel = supabase
      .channel(`operator-data-${operatorId}`)
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "payments",
          filter: `operator_id=eq.${operatorId}`,
        },
        () => notifyPaymentsChanged(),
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "sms_logs",
          filter: `operator_id=eq.${operatorId}`,
        },
        () => notifyPaymentsChanged(),
      )
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "payment_requests",
          filter: `operator_id=eq.${operatorId}`,
        },
        () => notifyPaymentsChanged(),
      )
      .subscribe();

    return () => {
      void supabase.removeChannel(channel);
    };
  }, [operatorId]);

  return null;
}
