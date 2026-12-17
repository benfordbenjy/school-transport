"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { Bus, Loader2 } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { normalizeKenyanPhone } from "@/lib/phone";
import { Button } from "@/components/ui/button";
import { Field, Input } from "@/components/ui/field";

export default function OnboardingPage() {
  const router = useRouter();
  const [userId, setUserId] = useState<string | null>(null);
  const [checking, setChecking] = useState(true);
  const [company, setCompany] = useState("");
  const [owner, setOwner] = useState("");
  const [phone, setPhone] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const supabase = createClient();
        const {
          data: { user },
        } = await supabase.auth.getUser();
        if (!user) {
          router.replace("/login");
          return;
        }
        const { data: existing } = await supabase
          .from("operators")
          .select("id")
          .eq("auth_user_id", user.id)
          .maybeSingle();
        if (existing) {
          router.replace("/dashboard");
          return;
        }
        if (!cancelled) {
          setUserId(user.id);
          setOwner(
            String(
              user.user_metadata.full_name ?? user.user_metadata.name ?? "",
            ),
          );
        }
      } catch (cause) {
        if (!cancelled) {
          setError(
            cause instanceof Error
              ? cause.message
              : "Could not load your account.",
          );
        }
      } finally {
        if (!cancelled) setChecking(false);
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [router]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!userId) return;

    let normalized: string;
    try {
      normalized = normalizeKenyanPhone(phone);
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Enter a valid phone number.",
      );
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const supabase = createClient();
      const { error: insertError } = await supabase.from("operators").insert({
        auth_user_id: userId,
        business_name: company.trim(),
        owner_name: owner.trim(),
        phone: normalized,
      });
      if (insertError) throw new Error(insertError.message);
      router.replace("/dashboard");
      router.refresh();
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Could not finish setting up your workspace.",
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="flex min-h-full flex-1 items-center justify-center px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-5 flex items-center justify-center gap-2.5">
          <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-paid text-white">
            <Bus className="h-5 w-5" aria-hidden="true" />
          </span>
          <span className="text-lg font-extrabold tracking-tight text-foreground">
            SchoolTransport Pay
          </span>
        </div>

        <div className="rounded-xl border border-line bg-card p-6 md:p-8">
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            Finish setting up
          </h1>
          <p className="mt-1 text-sm text-muted">
            Tell us about your shuttle so we can create your workspace.
          </p>

          {error ? (
            <p className="mt-4 rounded-md border border-overdue/20 bg-overdue/5 px-3 py-2 text-xs text-overdue">
              {error}
            </p>
          ) : null}

          {checking ? (
            <div className="mt-5 space-y-3" aria-busy="true" aria-label="Loading...">
              <div className="skeleton h-11 w-full rounded-md" />
              <div className="skeleton h-11 w-full rounded-md" />
              <div className="skeleton h-11 w-full rounded-md" />
              <div className="skeleton h-12 w-full rounded-md" />
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              <Field label="Shuttle or company name" htmlFor="onboarding-company">
                <Input
                  id="onboarding-company"
                  value={company}
                  onChange={(event) => setCompany(event.target.value)}
                  placeholder="e.g. Baraka Shuttle & School Services"
                  required
                />
              </Field>
              <Field label="Owner full name" htmlFor="onboarding-owner">
                <Input
                  id="onboarding-owner"
                  value={owner}
                  onChange={(event) => setOwner(event.target.value)}
                  placeholder="e.g. Peter Mwangi"
                  required
                />
              </Field>
              <Field
                label="Phone number"
                htmlFor="onboarding-phone"
                hint="07... or 254..."
              >
                <Input
                  id="onboarding-phone"
                  type="tel"
                  value={phone}
                  onChange={(event) => setPhone(event.target.value)}
                  placeholder="0712 345 678"
                  required
                />
              </Field>
              <Button type="submit" className="w-full" disabled={submitting}>
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Creating workspace...
                  </>
                ) : (
                  "Create my workspace"
                )}
              </Button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
