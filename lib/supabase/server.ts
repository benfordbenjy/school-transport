import { cookies } from "next/headers";
import { createServerClient } from "@supabase/ssr";
import type { Database } from "@/types/database";
import {
  REMEMBER_ME_COOKIE,
  applyRememberPreference,
  readRememberPreference,
} from "@/lib/supabase/cookies";

export async function createClient() {
  const cookieStore = await cookies();
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !anonKey) {
    throw new Error(
      "Supabase is not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.",
    );
  }

  return createServerClient<Database>(url, anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        const preference = readRememberPreference(
          cookieStore.get(REMEMBER_ME_COOKIE)?.value,
        );
        for (const cookie of cookiesToSet) {
          const adjusted = applyRememberPreference(cookie, preference);
          try {
            cookieStore.set(adjusted.name, adjusted.value, adjusted.options);
          } catch {
            // Server Components cannot set cookies; proxy.ts refreshes the session.
          }
        }
      },
    },
  });
}
