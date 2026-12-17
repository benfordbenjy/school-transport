"use client";

import { useState } from "react";
import { Loader2 } from "lucide-react";
import { createClient, setRememberMeCookie } from "@/lib/supabase/client";
import { GoogleIcon } from "./google-icon";

export function GoogleSignInButton({
  intent = "operator",
  rememberMe = true,
  label = "Continue with Google",
}: {
  intent?: "operator" | "admin";
  rememberMe?: boolean;
  label?: string;
}) {
  const [redirecting, setRedirecting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleClick() {
    setRedirecting(true);
    setError(null);
    try {
      setRememberMeCookie(rememberMe);
      const supabase = createClient();
      const next = intent === "admin" ? "/admin" : "/dashboard";
      const redirectTo = `${window.location.origin}/auth/callback?intent=${intent}&remember=${
        rememberMe ? "1" : "0"
      }&next=${encodeURIComponent(next)}`;
      const { error: oauthError } = await supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo },
      });
      if (oauthError) throw oauthError;
    } catch (cause) {
      setRedirecting(false);
      setError(
        cause instanceof Error ? cause.message : "Google sign-in failed.",
      );
    }
  }

  return (
    <div>
      <button
        type="button"
        onClick={() => void handleClick()}
        disabled={redirecting}
        className="flex h-12 w-full items-center justify-center gap-3 rounded-md border border-[#747775] bg-white px-4 text-sm font-medium text-[#1F1F1F] transition-colors hover:bg-[#f8f9fa] disabled:opacity-70"
      >
        <GoogleIcon className="h-5 w-5 shrink-0" />
        {label}
        {redirecting ? (
          <Loader2 className="h-4 w-4 animate-spin text-[#4285F4]" />
        ) : null}
      </button>
      {error ? (
        <p className="mt-1.5 text-xs text-overdue">{error}</p>
      ) : null}
    </div>
  );
}
