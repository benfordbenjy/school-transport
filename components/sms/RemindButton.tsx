"use client";

import { useEffect, useState } from "react";
import { Send } from "lucide-react";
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
  onStatusChange?: (status: string) => void;
  status?:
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
}

export function RemindButton({
  childId,
  childName,
  parentPhone,
  balanceKes,
  onStatusChange,
  status: providedStatus,
  onRemind,
  operatorId,
}: RemindButtonProps) {
  const [status, setStatus] = useState<"idle" | "queued" | "sent" | "delivered" | "failed" | "blocked_no_provider" | "blocked_quota" | "blocked_no_credits">(providedStatus ?? "idle");
  const [errorReason, setErrorReason] = useState<string | null>(null);
  const [logId, setLogId] = useState<string | null>(null);
  const [queuedId, setQueuedId] = useState<string | null>(null);

  // If status prop is provided, use it and skip the DB fetch; otherwise fetch from DB on mount
  useEffect(() => {
    if (providedStatus) {
      onStatusChange?.(providedStatus);
      return;
    }
    async function loadStatus() {
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const statusMap = await getLatestReminderStatusByChild(
        supabase,
        operatorId ?? user.id,
        [childId],
      );

      // statusMap is a plain Record<string, ReminderStatusDetail>, not a Map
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
      setQueuedId(detail.logId ?? null);

      // Notify parent component of state change
      onStatusChange?.(detail.status);
    }
    loadStatus();
  }, [providedStatus, childId, operatorId, onStatusChange]);

  // Handle reminder send
  async function handleRemind() {
    setErrorReason(null);

    try {
      if (onRemind) {
        onRemind(childId);
        return;
      }

      await queueReminder(childId);

      // Re-fetch status after queue
      const supabase = createClient();
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const statusMap = await getLatestReminderStatusByChild(
          supabase,
          operatorId ?? user.id,
          [childId],
        );
        const detail = statusMap[childId] ?? { status: "queued" };

        setStatus(detail.status);
        setErrorReason(detail.errorReason ?? null);
        setLogId(detail.logId ?? null);
        setQueuedId(detail.logId ?? null);
      }
    } catch (cause) {
      setErrorReason(
        cause instanceof Error ? cause.message : "Could not queue the reminder.",
      );
    }
  }

  // Handle cancel/unqueue
  async function handleCancel() {
    const supabase = createClient();
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    // Delete the queued SMS log row for this child and operator
    const { error } = await supabase
      .from("sms_logs")
      .delete()
      .eq("id", logId!)
      .eq("operator_id", operatorId ?? user.id)
      .eq("kind", "overdue_reminder");

    if (error) throw error;

    // Re-fetch status
    const statusMap = await getLatestReminderStatusByChild(
      supabase,
      operatorId ?? user.id,
      [childId],
    );
    const detail = statusMap[childId] ?? { status: "idle" };

    setStatus(detail.status);
    setErrorReason(detail.errorReason ?? null);
    setLogId(detail.logId ?? null);
    setQueuedId(detail.logId ?? null);
  }

  // State-based rendering
  switch (status) {
    case "idle": {
      return (
        <Button
          size="sm"
          variant="primary"
          onClick={() => void handleRemind()}
          disabled={false}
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
          className="h-12 min-h-[48px] py-2 px-4 rounded-md font-medium bg-background text-muted"
          aria-label="Queued - click for options"
        >
          <Send className="h-4 w-4 me-2" />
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
          disabled={false}
          className="h-12 min-h-[48px] py-2 px-4 rounded-md font-medium text-foreground"
        >
          <Send className="h-4 w-4 me-2" />
          Remind
        </Button>
      );
    }
  }
}