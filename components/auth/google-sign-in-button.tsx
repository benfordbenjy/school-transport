"use client";

import Script from "next/script";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import {
  GOOGLE_GIS_SCRIPT_SRC,
  generateNoncePair,
  type GoogleCredentialResponse,
} from "@/lib/google-gis";
import {
  clearAuthCookies,
  createClient,
  makeAuthCookiesSessionOnly,
  setRememberMeCookie,
} from "@/lib/supabase/client";

export function GoogleSignInButton({
  intent = "operator",
  rememberMe = true,
  text = "continue_with",
}: {
  intent?: "operator" | "admin";
  rememberMe?: boolean;
  text?: "continue_with" | "signup_with";
}) {
  const router = useRouter();
  const containerRef = useRef<HTMLDivElement>(null);
  const [scriptReady, setScriptReady] = useState(false);
  const [scriptError, setScriptError] = useState(false);
  const [rendered, setRendered] = useState(false);
  const [exchanging, setExchanging] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;

  useEffect(() => {
    if (!clientId) return;
    const container = containerRef.current;
    if (!container) return;
    if (!scriptReady && !window.google?.accounts?.id) return;

    let cancelled = false;

    async function setup() {
      const gis = window.google?.accounts?.id;
      if (!gis) return;

      const { nonce, hashedNonce } = await generateNoncePair();
      if (cancelled) return;

      const availableWidth = Math.round(container!.clientWidth) || 320;
      const width = Math.min(400, Math.max(200, availableWidth));

      async function handleCredential(response: GoogleCredentialResponse) {
        if (!response.credential) return;
        setExchanging(true);
        setError(null);
        try {
          setRememberMeCookie(rememberMe);
          const supabase = createClient();
          const { data, error: tokenError } =
            await supabase.auth.signInWithIdToken({
              provider: "google",
              token: response.credential,
              nonce,
            });
          if (tokenError) throw tokenError;
          if (!rememberMe) makeAuthCookiesSessionOnly();

          if (intent === "admin") {
            const verify = await fetch("/api/admin/verify-session");
            const payload = (await verify.json().catch(() => null)) as {
              isAdmin?: boolean;
            } | null;
            if (!verify.ok || !payload?.isAdmin) {
              await supabase.auth.signOut();
              clearAuthCookies();
              setError(
                "Access denied. This account does not have Super Admin privileges.",
              );
              return;
            }
            router.replace("/admin");
          } else {
            const userId = data.user?.id;
            const { data: operatorRow } = userId
              ? await supabase
                  .from("operators")
                  .select("id")
                  .eq("auth_user_id", userId)
                  .maybeSingle()
              : { data: null };
            router.replace(operatorRow ? "/dashboard" : "/onboarding");
          }
          router.refresh();
        } catch (cause) {
          setError(
            cause instanceof Error
              ? cause.message
              : "Google sign-in failed. Try email and password instead.",
          );
        } finally {
          setExchanging(false);
        }
      }

      gis.initialize({
        client_id: clientId!,
        nonce: hashedNonce,
        callback: (response) => {
          void handleCredential(response);
        },
        auto_select: false,
        ux_mode: "popup",
      });
      container!.innerHTML = "";
      gis.renderButton(container!, {
        type: "standard",
        theme: "outline",
        size: "large",
        text,
        shape: "rectangular",
        logo_alignment: "left",
        width,
      });
      setRendered(true);
    }

    void setup();

    return () => {
      cancelled = true;
      window.google?.accounts?.id?.cancel();
    };
  }, [clientId, scriptReady, text, rememberMe, intent, router]);

  if (!clientId) {
    return (
      <p className="rounded-md border border-line bg-background px-3 py-2 text-xs leading-5 text-muted">
        Google sign-in isn&apos;t configured yet. Use email and password below.
      </p>
    );
  }

  return (
    <div className="space-y-1.5">
      <Script
        src={GOOGLE_GIS_SCRIPT_SRC}
        strategy="afterInteractive"
        onReady={() => setScriptReady(true)}
        onError={() => setScriptError(true)}
      />
      <div className="relative h-12 w-full overflow-hidden">
        <div
          ref={containerRef}
          className="flex h-12 w-full items-center justify-center"
        />
        {!rendered && !scriptError ? (
          <div
            className="absolute inset-0 h-12 w-full rounded-md bg-[#ECEAE4]"
            aria-hidden="true"
          />
        ) : null}
        {exchanging ? (
          <div
            className="absolute inset-0 flex items-center justify-center rounded-md bg-white/80"
            aria-busy="true"
            aria-label="Signing in..."
          >
            <Loader2 className="h-5 w-5 animate-spin text-[#4285F4]" />
          </div>
        ) : null}
      </div>
      {scriptError ? (
        <p className="rounded-md border border-line bg-background px-3 py-2 text-xs leading-5 text-muted">
          Google sign-in couldn&apos;t load (an extension may be blocking it).
          Use email and password below.
        </p>
      ) : null}
      {error ? <p className="text-xs text-overdue">{error}</p> : null}
    </div>
  );
}
