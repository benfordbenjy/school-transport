import { NextResponse } from "next/server";
import { adminErrorResponse, requirePlatformAdmin } from "@/lib/admin-auth";
import { getHashbackBalance } from "@/lib/hashback";
import type { AdminHashbackCredit, AdminOverview } from "@/types";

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

    let hashbackCredit: AdminHashbackCredit;
    if (process.env.HASHBACK_MODE === "live" && process.env.HASHBACK_API_KEY) {
      try {
        const balance = await getHashbackBalance();
        hashbackCredit = {
          available: true,
          balanceKes: balance.balanceKes,
          units: balance.units,
        };
      } catch (cause) {
        hashbackCredit = {
          available: false,
          message:
            cause instanceof Error
              ? cause.message
              : "Could not fetch the HashBack balance.",
        };
      }
    } else {
      hashbackCredit = {
        available: false,
        message:
          "Sandbox mode - set HASHBACK_MODE=live with a real API key to see the master balance.",
      };
    }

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
      hashbackCredit,
    };
    return NextResponse.json(overview);
  } catch (cause) {
    return adminErrorResponse(cause);
  }
}
