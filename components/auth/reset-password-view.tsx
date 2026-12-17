"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { Check, CheckCircle2, Eye, EyeOff, Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { AuthCardLayout } from "./auth-card-layout";

export function ResetPasswordView({
  scope,
}: {
  scope: "operator" | "admin";
}) {
  const router = useRouter();
  const [hasSession, setHasSession] = useState<boolean | null>(null);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    let cancelled = false;
    async function check() {
      try {
        const { data } = await createClient().auth.getUser();
        if (!cancelled) setHasSession(Boolean(data.user));
      } catch {
        if (!cancelled) setHasSession(false);
      }
    }
    void check();
    return () => {
      cancelled = true;
    };
  }, []);

  const longEnough = password.length >= 8;
  const matches = confirm.length > 0 && password === confirm;
  const forgotHref =
    scope === "admin" ? "/forgot-password?scope=admin" : "/forgot-password";

  async function finishRedirect() {
    if (scope === "admin") {
      const response = await fetch("/api/admin/verify-session");
      const payload = (await response.json().catch(() => null)) as {
        isAdmin?: boolean;
      } | null;
      router.replace(response.ok && payload?.isAdmin ? "/admin" : "/dashboard");
    } else {
      router.replace("/dashboard");
    }
    router.refresh();
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!longEnough) {
      setError("Use at least 8 characters.");
      return;
    }
    if (password !== confirm) {
      setError("The passwords do not match.");
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const { error: updateError } = await createClient().auth.updateUser({
        password,
      });
      if (updateError) throw updateError;
      setDone(true);
      window.setTimeout(() => {
        void finishRedirect();
      }, 1200);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Could not update the password.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthCardLayout
      variant={scope}
      title="Choose a new password"
      subtitle="Use at least 8 characters."
    >
      {hasSession === null ? (
        <div className="space-y-3" aria-busy="true" aria-label="Loading...">
          <div className="skeleton h-11 w-full rounded-md" />
          <div className="skeleton h-11 w-full rounded-md" />
          <div className="skeleton h-12 w-full rounded-md" />
        </div>
      ) : hasSession === false ? (
        <div className="space-y-4">
          <p className="rounded-md border border-due/20 bg-due/5 px-3 py-2 text-xs text-due">
            This reset link is missing or has expired.
          </p>
          <Link
            href={forgotHref}
            className="inline-flex h-12 w-full items-center justify-center rounded-md bg-foreground text-sm font-medium text-white hover:bg-foreground/90"
          >
            Request a new reset link
          </Link>
        </div>
      ) : done ? (
        <div className="space-y-3">
          <div className="flex items-start gap-2.5 rounded-md border border-paid/20 bg-paid/5 px-3 py-2.5">
            <CheckCircle2
              className="mt-0.5 h-4 w-4 shrink-0 text-paid"
              aria-hidden="true"
            />
            <p className="text-xs leading-5 text-foreground">
              Password updated. Taking you to your workspace...
            </p>
          </div>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          {error ? (
            <p className="rounded-md border border-overdue/20 bg-overdue/5 px-3 py-2 text-xs text-overdue">
              {error}
            </p>
          ) : null}

          <Field label="New password" htmlFor="new-password">
            <div className="relative">
              <Input
                id="new-password"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="Enter a new password"
                className="pr-12"
                required
              />
              <button
                type="button"
                onClick={() => setShowPassword((previous) => !previous)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="absolute inset-y-0 right-0 flex w-12 items-center justify-center text-muted hover:text-foreground"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" />
                ) : (
                  <Eye className="h-4 w-4" />
                )}
              </button>
            </div>
          </Field>

          <Field label="Confirm new password" htmlFor="confirm-password">
            <Input
              id="confirm-password"
              type={showPassword ? "text" : "password"}
              autoComplete="new-password"
              value={confirm}
              onChange={(event) => setConfirm(event.target.value)}
              placeholder="Repeat the new password"
              required
            />
          </Field>

          <ul className="space-y-1 text-xs text-muted">
            <li className="flex items-center gap-1.5">
              <Check
                className={`h-3.5 w-3.5 ${longEnough ? "text-paid" : "text-muted/50"}`}
              />
              At least 8 characters
            </li>
            <li className="flex items-center gap-1.5">
              <Check
                className={`h-3.5 w-3.5 ${matches ? "text-paid" : "text-muted/50"}`}
              />
              Passwords match
            </li>
          </ul>

          <Button type="submit" className="w-full" disabled={submitting}>
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Updating...
              </>
            ) : (
              "Update Password"
            )}
          </Button>
        </form>
      )}
    </AuthCardLayout>
  );
}
