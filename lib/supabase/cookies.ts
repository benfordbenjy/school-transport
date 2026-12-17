import type { CookieOptions } from "@supabase/ssr";

export const REMEMBER_ME_COOKIE = "stp_remember_me";

export type RememberPreference = "session" | "persistent";

export interface AuthCookie {
  name: string;
  value: string;
  options: CookieOptions;
}

export function readRememberPreference(
  value: string | null | undefined,
): RememberPreference {
  return value === "0" ? "session" : "persistent";
}

export function applyRememberPreference(
  cookie: AuthCookie,
  preference: RememberPreference,
): AuthCookie {
  if (preference !== "session" || !cookie.name.startsWith("sb-")) {
    return cookie;
  }
  const options = { ...cookie.options };
  delete options.maxAge;
  delete options.expires;
  return { ...cookie, options };
}

export function rememberMeCookieOptions(): CookieOptions {
  return {
    path: "/",
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
  };
}

export function serializeCookie(cookie: AuthCookie): string {
  const { name, value, options } = cookie;
  const parts = [`${name}=${encodeURIComponent(value)}`];
  parts.push(`Path=${options.path ?? "/"}`);
  if (options.maxAge !== undefined) parts.push(`Max-Age=${options.maxAge}`);
  if (options.expires) {
    parts.push(`Expires=${new Date(options.expires).toUTCString()}`);
  }
  if (options.domain) parts.push(`Domain=${options.domain}`);
  if (typeof options.sameSite === "string") {
    const sameSite = options.sameSite;
    parts.push(
      `SameSite=${sameSite.charAt(0).toUpperCase()}${sameSite.slice(1).toLowerCase()}`,
    );
  } else if (options.sameSite === true) {
    parts.push("SameSite=Strict");
  }
  if (options.secure) parts.push("Secure");
  return parts.join("; ");
}
