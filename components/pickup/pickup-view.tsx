"use client";

import {
  useCallback,
  useEffect,
  useState,
  type FormEvent,
} from "react";
import {
  Bus,
  Check,
  LockKeyhole,
  MessageSquareText,
  ShieldCheck,
} from "lucide-react";
import type { PickupChild, PickupRequestBody, PickupResponse } from "@/types";
import { cn, initials } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/field";
import { SkeletonCardList } from "@/components/ui/skeleton";

function PickupStatusBadge({ status }: { status: PickupChild["status"] }) {
  const tone =
    status === "CLEARED" ? "paid" : status === "OVERDUE" ? "overdue" : "due";
  return (
    <Badge tone={tone} className="uppercase tracking-wide">
      {status}
    </Badge>
  );
}

export function PickupView({ routeId }: { routeId: string }) {
  const [data, setData] = useState<PickupResponse | null>(null);
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyChildId, setBusyChildId] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const call = useCallback(
    async (body: PickupRequestBody): Promise<PickupResponse> => {
      const response = await fetch(`/api/pickup/${routeId}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const payload = (await response.json().catch(() => null)) as
        | PickupResponse
        | null;
      if (!payload || !("status" in payload)) {
        throw new Error(`Request failed (${response.status}).`);
      }
      setData(payload);
      if (payload.status === "error") throw new Error(payload.message);
      return payload;
    },
    [routeId],
  );

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        await call({ action: "roster" });
      } catch (cause) {
        if (!cancelled) {
          setError(
            cause instanceof Error
              ? cause.message
              : "Could not load this route.",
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
  }, [call]);

  function showToast(message: string) {
    setToast(message);
    window.setTimeout(() => setToast(null), 5000);
  }

  async function handleUnlock(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    try {
      const payload = await call({ action: "roster", pin });
      if (payload.status === "locked") {
        setError("That PIN is not correct.");
        setPin("");
      }
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Could not unlock this route.",
      );
    }
  }

  async function handleToggle(child: PickupChild) {
    setBusyChildId(child.id);
    try {
      await call({ action: "toggle", childId: child.id, pin });
    } catch (cause) {
      showToast(
        cause instanceof Error ? cause.message : "Could not update pickup.",
      );
    } finally {
      setBusyChildId(null);
    }
  }

  async function handleRemind(child: PickupChild) {
    setBusyChildId(child.id);
    try {
      const payload = await call({ action: "remind", childId: child.id, pin });
      if (payload.status === "ready" && payload.reminder) {
        showToast(
          payload.reminder.status === "sent"
            ? `Reminder sent for ${payload.reminder.childName}.`
            : `Reminder failed: ${payload.reminder.message ?? "Unknown error"}`,
        );
      }
    } catch (cause) {
      showToast(
        cause instanceof Error ? cause.message : "Could not send the reminder.",
      );
    } finally {
      setBusyChildId(null);
    }
  }

  return (
    <div className="mx-auto w-full max-w-2xl overflow-x-clip px-4 py-6 pb-16 md:max-w-3xl md:px-6 md:py-8">
      <div className="flex items-center gap-3">
        <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-paid text-white">
          <Bus className="h-5 w-5" aria-hidden="true" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-semibold text-foreground">
            Pickup checklist
          </p>
          <p className="text-xs text-muted">Morning route staff view</p>
        </div>
      </div>

      {error ? (
        <p className="mt-4 rounded-md border border-overdue/20 bg-overdue/5 px-3 py-2 text-sm text-overdue">
          {error}
        </p>
      ) : null}

      {loading ? (
        <div className="mt-6" aria-busy="true" aria-label="Loading...">
          <SkeletonCardList count={4} />
        </div>
      ) : null}

      {!loading && data?.status === "locked" ? (
        <section className="mt-6 rounded-xl border border-line bg-card p-6">
          <div className="flex h-12 w-12 items-center justify-center rounded-full bg-due/10 text-due">
            <LockKeyhole className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="mt-4 text-lg font-semibold text-foreground">
            {data.routeName}
          </h1>
          <p className="mt-1 text-sm text-muted">
            Enter the 4-digit staff PIN to open this route.
          </p>
          <form onSubmit={handleUnlock} className="mt-4 space-y-3">
            <Input
              value={pin}
              onChange={(event) =>
                setPin(event.target.value.replace(/\D/g, "").slice(0, 4))
              }
              inputMode="numeric"
              maxLength={4}
              autoComplete="one-time-code"
              placeholder="••••"
              className="text-center text-lg tracking-[0.5em]"
              aria-label="Staff PIN"
              required
            />
            <Button
              type="submit"
              className="w-full"
              disabled={pin.length !== 4}
            >
              <ShieldCheck className="h-4 w-4" />
              Unlock route
            </Button>
          </form>
          <p className="mt-4 text-xs leading-5 text-muted">
            No parent accounts are involved. Ask the transport operator for the
            route PIN.
          </p>
        </section>
      ) : null}

      {!loading && data?.status === "not_found" ? (
        <section className="mt-6 rounded-xl border border-line bg-card p-6 text-center">
          <p className="text-sm font-medium text-foreground">
            Route not found
          </p>
          <p className="mt-1 text-xs text-muted">
            Check the link with your transport operator.
          </p>
        </section>
      ) : null}

      {!loading && data?.status === "ready" ? (
        <section className="mt-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-line bg-card px-4 py-3">
            <div>
              <p className="text-sm font-semibold text-foreground">
                {data.routeName}
              </p>
              <p className="text-xs text-muted">
                {data.vanRegistration ?? "No van assigned"} ·{" "}
                {data.children.length} children
              </p>
            </div>
            <div className="text-right">
              <p className="text-xs text-muted">Picked up</p>
              <p className="text-sm font-semibold tabular-nums text-foreground">
                {data.pickedCount} / {data.children.length}
              </p>
            </div>
          </div>

          {data.children.length === 0 ? (
            <p className="rounded-lg border border-dashed border-line bg-card px-4 py-10 text-center text-xs text-muted">
              No children are assigned to this route yet.
            </p>
          ) : (
            <ul className="space-y-3">
              {data.children.map((child) => {
                const busy = busyChildId === child.id;
                return (
                  <li
                    key={child.id}
                    className={cn(
                      "rounded-lg border bg-card p-4",
                      child.pickedUp
                        ? "border-paid/30 bg-paid/5"
                        : "border-line",
                    )}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3">
                        <span
                          className={cn(
                            "flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-xs font-semibold",
                            child.pickedUp
                              ? "bg-paid/10 text-paid"
                              : "bg-background text-muted",
                          )}
                        >
                          {initials(child.fullName)}
                        </span>
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-foreground">
                            {child.fullName}
                          </p>
                          <p className="text-xs text-muted">
                            {child.schoolName}
                            {child.grade ? ` · ${child.grade}` : ""}
                          </p>
                        </div>
                      </div>
                      <PickupStatusBadge status={child.status} />
                    </div>

                    <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
                      <Button
                        className="flex-1"
                        variant={child.pickedUp ? "secondary" : "primary"}
                        onClick={() => void handleToggle(child)}
                        disabled={busy}
                      >
                        {child.pickedUp ? (
                          <>
                            <Check className="h-4 w-4" />
                            Picked up
                          </>
                        ) : (
                          <>
                            <Bus className="h-4 w-4" />
                            Mark picked up
                          </>
                        )}
                      </Button>
                      {child.status === "OVERDUE" ? (
                        <Button
                          variant="danger"
                          onClick={() => void handleRemind(child)}
                          disabled={busy}
                        >
                          <MessageSquareText className="h-4 w-4" />
                          {busy ? "Sending..." : "Send Overdue SMS"}
                        </Button>
                      ) : null}
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      ) : null}

      {toast ? (
        <div className="fixed inset-x-4 bottom-4 z-50 mx-auto flex max-w-md items-center justify-between gap-3 rounded-md bg-foreground px-3 py-2 text-xs text-white shadow-lg">
          <span>{toast}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Dismiss"
            className="shrink-0 text-white/70 hover:text-white"
          >
            ×
          </button>
        </div>
      ) : null}
    </div>
  );
}
