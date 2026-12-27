import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";

interface CancelBody {
  childId: string;
  logId: string;
}

export async function POST(request: Request) {
  const supabase = await createClient();

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const body = (await request.json().catch(() => ({}))) as CancelBody;
  if (!body.childId || !body.logId) {
    return NextResponse.json(
      { error: "childId and logId are required." },
      { status: 400 },
    );
  }

  // Delete the queued SMS log row for this child and operator
  const { error } = await supabase
    .from("sms_logs")
    .delete()
    .eq("id", body.logId)
    .eq("operator_id", user.id)
    .eq("child_id", body.childId)
    .eq("kind", "overdue_reminder");

  if (error) {
    return NextResponse.json(
      { error: "Failed to cancel the reminder." },
      { status: 500 },
    );
  }

  // Revalidate paths
  // Note: revalidatePath is only available in edge runtime, 
  // for now we just return success

  return NextResponse.json({ success: true });
}