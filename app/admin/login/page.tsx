"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, ShieldCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";

export default function AdminLoginPage() {
  const router = useRouter();
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);

    const formData = new FormData(event.currentTarget);
    const email = String(formData.get("email") ?? "");
    const password = String(formData.get("password") ?? "");

    try {
      const supabase = createClient();
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      if (signInError) {
        setError(signInError.message);
        return;
      }

      const response = await fetch("/api/admin/verify-session");
      const payload = (await response.json().catch(() => null)) as {
        isAdmin?: boolean;
        error?: string;
      } | null;
      if (!response.ok || !payload?.isAdmin) {
        await supabase.auth.signOut();
        setError(
          "Access denied. This account does not have Super Admin privileges.",
        );
        return;
      }

      router.replace("/admin");
      router.refresh();
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Could not sign in. Try again.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-full flex-1 items-center justify-center px-4 py-10">
      <div className="w-full max-w-md rounded-xl border border-line bg-card p-6 md:p-8">
        <div className="flex h-11 w-11 items-center justify-center rounded-lg bg-paid text-white">
          <ShieldCheck className="h-5 w-5" aria-hidden="true" />
        </div>
        <h1 className="mt-4 text-2xl font-semibold tracking-tight text-foreground">
          Super Admin
        </h1>
        <p className="mt-1 text-sm text-muted">
          Sign in to manage operators and subscription plans.
        </p>

        {error ? (
          <p className="mt-4 rounded-md border border-overdue/20 bg-overdue/5 px-3 py-2 text-xs text-overdue">
            {error}
          </p>
        ) : null}

        <form onSubmit={handleSubmit} className="mt-5 space-y-4">
          <Field label="Admin email" htmlFor="admin-email">
            <Input
              id="admin-email"
              name="email"
              type="email"
              autoComplete="email"
              placeholder="you@example.com"
              required
            />
          </Field>
          <Field label="Password" htmlFor="admin-password">
            <div className="relative">
              <Input
                id="admin-password"
                name="password"
                type={showPassword ? "text" : "password"}
                autoComplete="current-password"
                placeholder="Enter your password"
                className="pr-12"
                minLength={6}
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
          <Button type="submit" className="w-full" disabled={submitting}>
            {submitting ? "Signing in..." : "Sign In to Admin Panel"}
          </Button>
        </form>

        <p className="mt-5 border-t border-line pt-4 text-xs leading-5 text-muted">
          Admin accounts are managed by the platform founder. Transport
          operators sign in at{" "}
          <a href="/login" className="font-medium text-paid hover:underline">
            the operator app
          </a>
          .
        </p>
        <p className="mt-2 text-xs leading-5 text-muted">
          Tip: use a separate browser or an incognito window for the admin
          panel - signing in as an operator in this browser replaces your
          admin session.
        </p>
      </div>
    </div>
  );
}
