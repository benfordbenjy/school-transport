"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { ArrowRight } from "lucide-react";
import { GoogleSignInButton } from "@/components/auth/google-sign-in-button";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";
import { createClient } from "@/lib/supabase/client";

export default function SignUpPage() {
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    setMessage(null);

    const formData = new FormData(event.currentTarget);
    const company = String(formData.get("company") ?? "");
    const owner = String(formData.get("owner") ?? "");
    const phone = String(formData.get("phone") ?? "");
    const email = String(formData.get("email") ?? "");
    const password = String(formData.get("password") ?? "");

    try {
      const supabase = createClient();
      const { data, error: signUpError } = await supabase.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback`,
          data: {
            business_name: company,
            owner_name: owner,
            phone,
          },
        },
      });
      if (signUpError) {
        setError(signUpError.message);
        return;
      }
      if (data.session) {
        router.push("/dashboard");
        router.refresh();
        return;
      }
      setMessage(
        "Account created. Check your email to confirm it, then sign in.",
      );
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Could not create the account. Try again.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="w-full max-w-md rounded-xl border border-line bg-card p-6 md:p-8">
      <span className="inline-flex items-center rounded-full border border-paid/20 bg-paid/10 px-2.5 py-0.5 text-xs font-medium text-paid">
        Transport providers only
      </span>
      <h1 className="mt-4 text-2xl font-semibold tracking-tight text-foreground">
        Create your operator account
      </h1>
      <p className="mt-1 text-sm text-muted">
        Set up your shuttle or school van business in a minute.
      </p>

      <div className="mt-5">
        <GoogleSignInButton label="Sign up with Google" />
        <p className="mt-2 text-[11px] leading-5 text-muted">
          We&apos;ll ask for your shuttle name and phone number on the next
          step.
        </p>
      </div>

      <div className="my-4 flex items-center gap-3">
        <span className="h-px flex-1 bg-line" />
        <span className="text-[11px] font-medium tracking-wide text-muted uppercase">
          or register with email
        </span>
        <span className="h-px flex-1 bg-line" />
      </div>

      {error ? (
        <p className="mt-4 rounded-md border border-overdue/20 bg-overdue/5 px-3 py-2 text-xs text-overdue">
          {error}
        </p>
      ) : null}
      {message ? (
        <p className="mt-4 rounded-md border border-paid/20 bg-paid/5 px-3 py-2 text-xs text-paid">
          {message}
        </p>
      ) : null}

      <form onSubmit={handleSubmit} className="mt-5 space-y-4">
        <Field label="Shuttle or company name" htmlFor="signup-company">
          <Input
            id="signup-company"
            name="company"
            autoComplete="organization"
            placeholder="e.g. Baraka Shuttle & School Services"
            required
          />
        </Field>
        <Field label="Owner name" htmlFor="signup-owner">
          <Input
            id="signup-owner"
            name="owner"
            autoComplete="name"
            placeholder="e.g. Peter Mwangi"
            required
          />
        </Field>
        <Field label="Phone number" htmlFor="signup-phone">
          <Input
            id="signup-phone"
            name="phone"
            type="tel"
            autoComplete="tel"
            placeholder="+254 7XX XXX XXX"
            required
          />
        </Field>
        <Field label="Email address" htmlFor="signup-email">
          <Input
            id="signup-email"
            name="email"
            type="email"
            autoComplete="email"
            placeholder="you@shuttle.co.ke"
            required
          />
        </Field>
        <Field
          label="Password"
          htmlFor="signup-password"
          hint="At least 6 characters."
        >
          <Input
            id="signup-password"
            name="password"
            type="password"
            autoComplete="new-password"
            placeholder="Create a password"
            minLength={6}
            required
          />
        </Field>
        <Button type="submit" className="w-full" disabled={submitting}>
          {submitting ? "Creating account..." : "Create account"}
          <ArrowRight className="h-4 w-4" />
        </Button>
      </form>

      <p className="mt-6 border-t border-line pt-4 text-sm text-muted">
        Already registered?{" "}
        <Link href="/login" className="font-medium text-paid hover:underline">
          Sign in
        </Link>
      </p>
    </div>
  );
}
