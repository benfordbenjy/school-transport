"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";

export default function SignUpPage() {
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSubmitting(true);
    router.push("/");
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

      <form onSubmit={handleSubmit} className="mt-6 space-y-4">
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
