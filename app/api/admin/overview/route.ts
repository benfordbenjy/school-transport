import { NextResponse } from "next/server";
import { adminErrorResponse, requirePlatformAdmin } from "@/lib/admin-auth";
import {
  getHashbackBalance,
  getHashbackConfigSafe,
} from "@/lib/hashback";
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

    const config = getHashbackConfigSafe();
    const smsProviderConnected = Boolean(
      config?.mode === "live" && config.apiKey,
    );

    let hashbackCredit: AdminHashbackCredit;
    if (smsProviderConnected) {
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
              : "Could not fetch the HashSMS balance.",
        };
      }
    } else {
      hashbackCredit = {
        available: false,
        message:
          "SMS provider not connected. Set SMS_PROVIDER_ENABLED=true, HASHBACK_SMS_MODE=live and HASHBACK_API_KEY to send real receipts.",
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
      smsProviderConnected,
    };
    return NextResponse.json(overview);
  } catch (cause) {
    return adminErrorResponse(cause);
  }
}
