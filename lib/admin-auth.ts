import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import type { PlatformAdminRow } from "@/types/database";

export class PlatformAdminError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "PlatformAdminError";
    this.status = status;
  }
}

export async function requirePlatformAdmin(): Promise<{
  admin: ReturnType<typeof createAdminClient>;
  adminRow: PlatformAdminRow;
  userId: string;
}> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new PlatformAdminError("Unauthorized.", 401);

  let admin: ReturnType<typeof createAdminClient>;
  try {
    admin = createAdminClient();
  } catch {
    throw new PlatformAdminError(
      "Admin access is not configured on the server.",
      503,
    );
  }

  const { data: adminRow } = await admin
    .from("platform_admins")
    .select("*")
    .eq("user_id", user.id)
    .maybeSingle();
  if (!adminRow) throw new PlatformAdminError("Forbidden.", 403);

  return { admin, adminRow, userId: user.id };
}

export function adminErrorResponse(cause: unknown): NextResponse {
  if (cause instanceof PlatformAdminError) {
    return NextResponse.json(
      { error: cause.message },
      { status: cause.status },
    );
  }
  return NextResponse.json(
    {
      error:
        cause instanceof Error ? cause.message : "Something went wrong.",
    },
    { status: 500 },
  );
}
