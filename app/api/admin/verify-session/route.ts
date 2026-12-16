import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";

export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json(
      { isAdmin: false, error: "Unauthorized." },
      { status: 401 },
    );
  }

  let admin: ReturnType<typeof createAdminClient>;
  try {
    admin = createAdminClient();
  } catch {
    return NextResponse.json(
      { isAdmin: false, error: "Admin access is not configured on the server." },
      { status: 503 },
    );
  }

  const { data: adminRow } = await admin
    .from("platform_admins")
    .select("user_id, email")
    .eq("user_id", user.id)
    .maybeSingle();

  if (!adminRow) {
    return NextResponse.json(
      { isAdmin: false, error: "Not a platform admin." },
      { status: 403 },
    );
  }

  return NextResponse.json({ isAdmin: true, email: adminRow.email });
}
