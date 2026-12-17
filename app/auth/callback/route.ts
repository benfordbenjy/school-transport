import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  REMEMBER_ME_COOKIE,
  rememberMeCookieOptions,
} from "@/lib/supabase/cookies";

function safeNext(value: string | null): string | null {
  if (!value) return null;
  return value.startsWith("/") && !value.startsWith("//") ? value : null;
}

export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const intent = searchParams.get("intent") === "admin" ? "admin" : "operator";
  const remember = searchParams.get("remember");
  const requestedNext = safeNext(searchParams.get("next"));

  const isAdminIntent =
    intent === "admin" || Boolean(requestedNext?.startsWith("/admin"));
  const isRecovery =
    type === "recovery" ||
    Boolean(requestedNext?.startsWith("/reset-password"));
  const next = requestedNext ?? (isAdminIntent ? "/admin" : "/dashboard");

  const supabase = await createClient();

  function finalize(target: string): NextResponse {
    const response = NextResponse.redirect(new URL(target, origin));
    if (remember === "1" || remember === "0") {
      response.cookies.set(
        REMEMBER_ME_COOKIE,
        remember,
        rememberMeCookieOptions(),
      );
    }
    return response;
  }

  let authError: string | null = null;
  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    authError = error?.message ?? null;
  } else if (tokenHash && type) {
    const { error } = await supabase.auth.verifyOtp({
      token_hash: tokenHash,
      type,
    });
    authError = error?.message ?? null;
  } else {
    authError = "Missing authentication code.";
  }

  if (authError) {
    return finalize(
      isAdminIntent ? "/admin/login?error=auth" : "/login?error=auth",
    );
  }

  if (isRecovery) {
    return finalize(next);
  }

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return finalize(
      isAdminIntent ? "/admin/login?error=auth" : "/login?error=auth",
    );
  }

  if (isAdminIntent) {
    let isAdmin = false;
    try {
      const admin = createAdminClient();
      const { data } = await admin
        .from("platform_admins")
        .select("user_id")
        .eq("user_id", user.id)
        .maybeSingle();
      isAdmin = Boolean(data);
    } catch {
      isAdmin = false;
    }

    if (!isAdmin) {
      await supabase.auth.signOut();
      const response = NextResponse.redirect(
        new URL("/admin/login?error=access_denied", origin),
      );
      for (const cookie of request.cookies.getAll()) {
        if (cookie.name.startsWith("sb-")) {
          response.cookies.set(cookie.name, "", { path: "/", maxAge: 0 });
        }
      }
      return response;
    }

    return finalize("/admin");
  }

  const { data: operatorRow } = await supabase
    .from("operators")
    .select("id")
    .eq("auth_user_id", user.id)
    .maybeSingle();

  if (!operatorRow) {
    return finalize("/onboarding");
  }

  return finalize(next);
}
