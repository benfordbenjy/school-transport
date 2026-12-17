import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import type { Database } from "@/types/database";
import {
  REMEMBER_ME_COOKIE,
  applyRememberPreference,
  readRememberPreference,
  type AuthCookie,
} from "@/lib/supabase/cookies";

const AUTH_PATHS = [
  "/login",
  "/signup",
  "/forgot-password",
  "/reset-password",
  "/auth",
];

function isAuthPath(pathname: string): boolean {
  return AUTH_PATHS.some(
    (path) => pathname === path || pathname.startsWith(`${path}/`),
  );
}

export async function proxy(request: NextRequest) {
  let response = NextResponse.next({ request });
  let pendingCookies: AuthCookie[] = [];

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !anonKey) {
    return response;
  }

  const rememberPreference = readRememberPreference(
    request.cookies.get(REMEMBER_ME_COOKIE)?.value,
  );

  const supabase = createServerClient<Database>(url, anonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        pendingCookies = cookiesToSet.map((cookie) =>
          applyRememberPreference(cookie, rememberPreference),
        );
        for (const { name, value } of pendingCookies) {
          request.cookies.set(name, value);
        }
        response = NextResponse.next({ request });
        for (const { name, value, options } of pendingCookies) {
          response.cookies.set(name, value, options);
        }
      },
    },
  });

  let isSignedIn = false;
  try {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    isSignedIn = Boolean(user);
  } catch {
    isSignedIn = false;
  }

  function redirectTo(pathname: string): NextResponse {
    const redirectUrl = request.nextUrl.clone();
    redirectUrl.pathname = pathname;
    redirectUrl.search = "";
    const redirectResponse = NextResponse.redirect(redirectUrl);
    for (const { name, value, options } of pendingCookies) {
      redirectResponse.cookies.set(name, value, options);
    }
    return redirectResponse;
  }

  const { pathname } = request.nextUrl;
  const isAdminLogin = pathname === "/admin/login";
  const isAdminArea = pathname === "/admin" || pathname.startsWith("/admin/");

  if (isAdminLogin) {
    if (isSignedIn) {
      return redirectTo("/admin");
    }
    return response;
  }

  if (isAdminArea) {
    if (!isSignedIn) {
      return redirectTo("/admin/login");
    }
    return response;
  }

  const isPublicPath = pathname === "/" || isAuthPath(pathname);

  if (!isSignedIn && !isPublicPath) {
    return redirectTo("/login");
  }

  if (isSignedIn && (pathname === "/login" || pathname === "/signup")) {
    return redirectTo("/dashboard");
  }

  return response;
}

export const config = {
  matcher: [
    "/((?!api|pickup|auth/callback|_next/static|_next/image|favicon.ico|icon|apple-icon|opengraph-image|twitter-image|manifest\\.webmanifest|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
