import { NextResponse } from "next/server";
import { adminErrorResponse, requirePlatformAdmin } from "@/lib/admin";
import type { AdminOverview } from "@/types";

export async function GET() {
  try {
    const { admin } = await requirePlatformAdmin();
    const [operatorsResult, childrenResult, smsResult] = await Promise.all([
      admin.from("operators").select("id, subscription_status, trial_ends_at"),
      admin.from("children").select("id", { count: "exact", head: true }),
      admin.from("sms_logs").select("id", { count: "exact", head: true }),
    ]);
    if (operatorsResult.error) {
      throw new Error(operatorsResult.error.message);
    }

    const rows = operatorsResult.data ?? [];
    const now = Date.now();
    const isExpired = (trialEndsAt: string | null) =>
      Boolean(trialEndsAt) &&
      new Date(trialEndsAt as string).getTime() <= now;

    const overview: AdminOverview = {
      totalOperators: rows.length,
      activeAccounts: rows.filter((row) => row.subscription_status === "active")
        .length,
      trialAccounts: rows.filter(
        (row) =>
          row.subscription_status === "trial" && !isExpired(row.trial_ends_at),
      ).length,
      expiredAccounts: rows.filter(
        (row) =>
          row.subscription_status === "trial" && isExpired(row.trial_ends_at),
      ).length,
      totalChildren: childrenResult.count ?? 0,
      totalSms: smsResult.count ?? 0,
    };
    return NextResponse.json(overview);
  } catch (cause) {
    return adminErrorResponse(cause);
  }
}
