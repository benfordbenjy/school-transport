import { NextResponse } from "next/server";
import { adminErrorResponse, requirePlatformAdmin } from "@/lib/admin-auth";

export async function GET() {
  try {
    const { admin } = await requirePlatformAdmin();
    const { data, error } = await admin
      .from("platform_settings")
      .select("*")
      .eq("id", 1)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return NextResponse.json({ trialDays: data?.trial_days ?? 30 });
  } catch (cause) {
    return adminErrorResponse(cause);
  }
}

export async function PATCH(request: Request) {
  try {
    const { admin } = await requirePlatformAdmin();
    const body = (await request.json().catch(() => ({}))) as {
      trialDays?: number;
    };
    const trialDays = Math.round(Number(body.trialDays));
    if (!Number.isFinite(trialDays) || trialDays < 1 || trialDays > 365) {
      return NextResponse.json(
        { error: "Trial days must be between 1 and 365." },
        { status: 400 },
      );
    }

    const { data, error } = await admin
      .from("platform_settings")
      .upsert({ id: 1, trial_days: trialDays })
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return NextResponse.json({ trialDays: data.trial_days });
  } catch (cause) {
    return adminErrorResponse(cause);
  }
}
