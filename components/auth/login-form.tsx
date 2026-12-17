"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { SITE_NAME } from "@/lib/site";
import {
  createClient,
  makeAuthCookiesSessionOnly,
  setRememberMeCookie,
} from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { AuthCardLayout } from "./auth-card-layout";
import { GoogleSignInButton } from "./google-sign-in-button";

export function LoginForm({
  variant,
  initialError,
}: {
  variant: "operator" | "admin";
  initialError?: string | null;
}) {
  const router = useRouter();
  const isAdmin = variant === "admin";
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(!isAdmin);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(initialError ?? null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);

    const formData = new FormData(event.currentTarget);
    const email = String(formData.get("email") ?? "").trim();
    const password = String(formData.get("password") ?? "");

    try {
      setRememberMeCookie(rememberMe);
      const supabase = createClient();
      const { error: signInError } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      if (signInError) {
        setError(signInError.message);
        return;
      }
      if (!rememberMe) {
        makeAuthCookiesSessionOnly();
      }

      if (isAdmin) {
        const response = await fetch("/api/admin/verify-session");
        const payload = (await response.json().catch(() => null)) as {
          isAdmin?: boolean;
        } | null;
        if (!response.ok || !payload?.isAdmin) {
          await supabase.auth.signOut();
          setError(
            "Access denied. This account does not have Super Admin privileges.",
          );
          return;
        }
        router.replace("/admin");
      } else {
        router.push("/dashboard");
      }
      router.refresh();
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Could not sign in. Try again.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthCardLayout
      variant={variant}
      title={isAdmin ? "Admin sign in" : "Welcome back"}
      subtitle={
        isAdmin
          ? "Restricted access for platform administrators."
          : "Sign in to manage your children, routes and payments."
      }
      footer={
        isAdmin ? undefined : (
          <>
            New to {SITE_NAME}?{" "}
            <Link
              href="/signup"
              className="font-medium text-paid hover:underline"
            >
              Create account
            </Link>{" "}
            ·{" "}
            <Link href="/" className="font-medium text-paid hover:underline">
              Back to home
            </Link>
          </>
        )
      }
    >
      <GoogleSignInButton intent={variant} rememberMe={rememberMe} />

      <div className="my-4 flex items-center gap-3">
        <span className="h-px flex-1 bg-line" />
        <span className="text-[11px] font-medium tracking-wide text-muted uppercase">
          or continue with email
        </span>
        <span className="h-px flex-1 bg-line" />
      </div>

      {error ? (
        <p className="mb-4 rounded-md border border-overdue/20 bg-overdue/5 px-3 py-2 text-xs text-overdue">
          {error}
        </p>
      ) : null}

      <form onSubmit={handleSubmit} className="space-y-4">
        <Field label="Email address" htmlFor="login-email">
          <Input
            id="login-email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            required
          />
        </Field>
        <Field label="Password" htmlFor="login-password">
          <div className="relative">
            <Input
              id="login-password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              placeholder="Enter your password"
              minLength={6}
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

        <div className="flex flex-wrap items-center justify-between gap-2">
          <label className="flex min-h-12 cursor-pointer items-center gap-2 text-xs font-medium text-foreground">
            <input
              type="checkbox"
              checked={rememberMe}
              onChange={(event) => setRememberMe(event.target.checked)}
              className="h-4 w-4 rounded border-line accent-paid"
            />
            Keep me logged in on this device
          </label>
          <Link
            href={
              isAdmin ? "/forgot-password?scope=admin" : "/forgot-password"
            }
            className="text-xs font-medium text-paid hover:underline"
          >
            Forgot password?
          </Link>
        </div>

        <Button type="submit" className="w-full" disabled={submitting}>
          {submitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              Signing in...
            </>
          ) : isAdmin ? (
            "Sign In to Admin Panel"
          ) : (
            "Sign In"
          )}
        </Button>
      </form>
    </AuthCardLayout>
  );
}
