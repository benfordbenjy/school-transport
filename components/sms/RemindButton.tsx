"use client";

import { useEffect, useState } from "react";
import { Send, Clock } from "lucide-react";
import type { SmsLogRow } from "@/types/database";
import { createClient } from "@/lib/supabase/client";
import { getLatestReminderStatusByChild } from "@/lib/sms-status";
import { queueReminder } from "@/lib/reminders";
import { Button } from "@/components/ui/button";

interface RemindButtonProps {
  childId: string;
  childName: string;
  parentPhone: string;
  balanceKes: number;
  providedStatus?:
    | "idle"
    | "queued"
    | "sent"
    | "delivered"
    | "failed"
    | "blocked_no_provider"
    | "blocked_quota"
    | "blocked_no_credits";
  onRemind?: (childId: string) => void;
  operatorId?: string;
  isSubmitting?: boolean;
}

export function RemindButton({
  childId,
  childName,
  parentPhone,
  balanceKes,
  providedStatus,
  onRemind,
  operatorId,
  isSubmitting,
}: RemindButtonProps) {
  const [status, setStatus] = useState<"idle" | "queued" | "sent" | "delivered" | "failed" | "blocked_no_provider" | "blocked_quota" | "blocked_no_credits">(
    providedStatus ?? "idle",
  );
  const [errorReason, setErrorReason] = useState<string | null>(null);
  const [logId, setLogId] = useState<string | null>(null);

  // Sync status from provided prop when it changes; skip DB fetch when controlled
  useEffect(() => {
    if (providedStatus !== undefined) {
      setStatus(providedStatus ?? "idle");
      return;
    }
    // When not controlled by parent, fetch from DB
    async function loadStatus() {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const statusMap = await getLatestReminderStatusByChild(
        supabase,
        operatorId ?? user.id,
        [childId],
      );

      const detail = statusMap[childId] ?? {
        status: "idle",
        errorReason: null,
        errorCode: null,
        logId: null,
        createdAt: null,
      };

      setStatus(detail.status);
      setErrorReason(detail.errorReason ?? null);
      setLogId(detail.logId ?? null);
    }
    loadStatus();
  }, [providedStatus, childId, operatorId]);

  // Handle reminder send
  async function handleRemind() {
    if (onRemind) {
      onRemind(childId);
      return;
    }

    setErrorReason(null);

    // Optimistically set status to queued before the API call
    setStatus("queued");

    try {
      const result = await queueReminder(childId);

      // Reconcile with real response
      if (result.status === "queued") {
        setStatus("queued");
        setLogId(result.logId ?? null);
      } else if (
        result.status === "failed" ||
        result.status === "blocked_no_provider" ||
        result.status === "blocked_quota" ||
        result.status === "blocked_no_credits"
      ) {
        setStatus(result.status);
        setErrorReason(result.errorReason ?? null);
        setLogId(result.logId ?? null);
      } else {
        setStatus(result.status ?? "idle");
        setLogId(result.logId ?? null);
      }
    } catch (cause) {
      // Roll back to previous status on error
      const prevStatus = providedStatus ?? "idle";
      setStatus(prevStatus);
      setErrorReason(
        cause instanceof Error ? cause.message : "Could not queue the reminder.",
      );
      setLogId(null);
    }
  }

  // State-based rendering
  switch (status) {
    case "idle": {
      return (
        <Button
          size="sm"
          variant="primary"
          onClick={() => void handleRemind()}
          disabled={isSubmitting}
          className="h-12 min-h-[48px] py-2 px-4 rounded-md font-medium text-foreground"
        >
          <Send className="h-4 w-4 me-2" />
          Remind
        </Button>
      );
    }

    case "queued": {
      return (
        <Button
          size="sm"
          variant="secondary"
          disabled
          className="h-12 min-h-[48px] py-2 px-4 rounded-md font-medium text-muted"
          aria-label="Queued"
        >
          <Clock className="h-3.5 w-3.5" />
          <span className="align-middle">Queued</span>
        </Button>
      );
    }

    case "sent":
    case "delivered": {
      return (
        <Button
          size="sm"
          variant="secondary"
          disabled
          className="h-12 min-h-[48px] py-2 px-4 rounded-md font-medium bg-background text-muted"
          aria-label="Reminded"
        >
          <Send className="h-4 w-4 me-2" />
          <span className="align-middle">Reminded</span>
        </Button>
      );
    }

    case "failed":
    case "blocked_no_provider":
    case "blocked_quota":
    case "blocked_no_credits": {
      return (
        <Button
          size="sm"
          variant="secondary"
          disabled
          className="h-12 min-h-[48px] py-2 px-4 rounded-md font-medium bg-background text-muted"
          aria-label={`Retry SMS - ${status}`}
        >
          <Send className="h-4 w-4 me-2" />
          <span className="align-middle">Retry SMS</span>
        </Button>
      );
    }

    default: {
      return (
        <Button
          size="sm"
          variant="primary"
          onClick={() => void handleRemind()}
          disabled={isSubmitting}
          className="h-12 min-h-[48px] py-2 px-4 rounded-md font-medium text-foreground"
        >
          <Send className="h-4 w-4 me-2" />
          Remind
        </Button>
      );
    }
  }
}