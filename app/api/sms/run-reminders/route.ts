import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { getOperatorAccess } from "@/lib/plan-server";
import { runReminders, type ReminderRunResult } from "@/lib/reminder-engine";

interface ReminderRunResponse extends ReminderRunResult {
  scope: "all-operators" | "operator";
}

function isCronRequest(request: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  return request.headers.get("authorization") === `Bearer ${secret}`;
}

async function handle(request: Request): Promise<Response> {
  if (isCronRequest(request)) {
    let admin: ReturnType<typeof createAdminClient>;
    try {
      admin = createAdminClient();
    } catch (cause) {
      console.error("[reminders:cron] Admin client unavailable", cause);
      return NextResponse.json(
        { error: "Server not configured for cron runs." },
        { status: 503 },
      );
    }
    try {
      const result = await runReminders(admin);
      const payload: ReminderRunResponse = {
        ...result,
        scope: "all-operators",
      };
      return NextResponse.json(payload);
    } catch (cause) {
      return NextResponse.json(
        {
          error:
            cause instanceof Error
              ? cause.message
              : "Could not run reminders.",
        },
        { status: 500 },
      );
    }
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const { data: operator, error: operatorError } = await supabase
    .from("operators")
    .select("*")
    .eq("auth_user_id", user.id)
    .single();
  if (operatorError || !operator) {
    return NextResponse.json(
      { error: "Operator profile not found." },
      { status: 404 },
    );
  }

  const access = await getOperatorAccess(supabase, operator);
  if (!access.automatedSmsEnabled) {
    return NextResponse.json(
      {
        error: access.blocked
          ? access.blockReason
          : "Automated SMS is not included in your current plan. Upgrade to run reminders.",
      },
      { status: 403 },
    );
  }

  try {
    const result = await runReminders(supabase, operator.id);
    const payload: ReminderRunResponse = { ...result, scope: "operator" };
    return NextResponse.json(payload);
  } catch (cause) {
    return NextResponse.json(
      {
        error:
          cause instanceof Error ? cause.message : "Could not run reminders.",
      },
      { status: 500 },
    );
  }
}

export async function GET(request: Request) {
  return handle(request);
}

export async function POST(request: Request) {
  return handle(request);
}
