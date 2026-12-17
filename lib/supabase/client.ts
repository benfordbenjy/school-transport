import { createBrowserClient } from "@supabase/ssr";
import type { Database } from "@/types/database";
import {
  REMEMBER_ME_COOKIE,
  serializeCookie,
} from "@/lib/supabase/cookies";

export function setRememberMeCookie(remember: boolean): void {
  if (typeof document === "undefined") return;
  document.cookie = serializeCookie({
    name: REMEMBER_ME_COOKIE,
    value: remember ? "1" : "0",
    options: {
      path: "/",
      sameSite: "lax",
      secure: window.location.protocol === "https:",
    },
  });
}

export function clearAuthCookies(): void {
  if (typeof document === "undefined") return;
  for (const entry of document.cookie.split("; ").filter(Boolean)) {
    const [name] = entry.split("=");
    if (!name.startsWith("sb-")) continue;
    document.cookie = `${name}=; path=/; max-age=0; SameSite=Lax`;
  }
}

export function makeAuthCookiesSessionOnly(): void {
  if (typeof document === "undefined") return;
  const secure = window.location.protocol === "https:" ? "; Secure" : "";
  for (const entry of document.cookie.split("; ").filter(Boolean)) {
    const [name, ...rest] = entry.split("=");
    if (!name.startsWith("sb-")) continue;
    document.cookie = `${name}=${rest.join("=")}; path=/; SameSite=Lax${secure}`;
  }
}

export function createClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !anonKey) {
    throw new Error(
      "Supabase is not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.",
    );
  }

  return createBrowserClient<Database>(url, anonKey);
}
