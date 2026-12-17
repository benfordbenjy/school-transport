"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { CheckCircle2, Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { AuthCardLayout } from "./auth-card-layout";

export function ForgotPasswordView({
  scope,
}: {
  scope: "operator" | "admin";
}) {
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const loginHref = scope === "admin" ? "/admin/login" : "/login";

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    try {
      const supabase = createClient();
      const next =
        scope === "admin"
          ? "/reset-password?scope=admin"
          : "/reset-password";
      const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`;
      const { error } = await supabase.auth.resetPasswordForEmail(
        email.trim(),
        { redirectTo },
      );
      if (error) {
        console.error("Password reset request failed", error);
      }
    } catch (cause) {
      console.error("Password reset request failed", cause);
    } finally {
      setSubmitting(false);
      setSent(true);
    }
  }

  return (
    <AuthCardLayout
      variant={scope}
      title="Reset your password"
      subtitle="Enter your account email and we'll send a reset link."
      footer={
        <>
          Remembered it?{" "}
          <Link
            href={loginHref}
            className="font-medium text-paid hover:underline"
          >
            Back to sign in
          </Link>
        </>
      }
    >
      {sent ? (
        <div className="space-y-3">
          <div className="flex items-start gap-2.5 rounded-md border border-paid/20 bg-paid/5 px-3 py-2.5">
            <CheckCircle2
              className="mt-0.5 h-4 w-4 shrink-0 text-paid"
              aria-hidden="true"
            />
            <p className="text-xs leading-5 text-foreground">
              If an account exists for that email, we&apos;ve sent a password
              reset link.
            </p>
          </div>
          <p className="text-xs leading-5 text-muted">
            Check your Spam or Junk folder too. The link expires after a short
            time.
          </p>
          <Button
            variant="secondary"
            className="w-full"
            onClick={() => setSent(false)}
          >
            Use a different email
          </Button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          <Field label="Email address" htmlFor="reset-email">
            <Input
              id="reset-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="you@example.com"
              required
            />
          </Field>
          <Button type="submit" className="w-full" disabled={submitting}>
            {submitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Sending...
              </>
            ) : (
              "Send Reset Link"
            )}
          </Button>
        </form>
      )}
    </AuthCardLayout>
  );
}
