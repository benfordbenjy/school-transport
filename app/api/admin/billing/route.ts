import { NextResponse } from "next/server";
import { adminErrorResponse, requirePlatformAdmin } from "@/lib/admin-auth";
import { startOfUtcMonth } from "@/lib/sms-usage";
import type { AdminBillingPayment, AdminBillingSummary } from "@/types";

export async function GET() {
  try {
    const { admin } = await requirePlatformAdmin();
    const [requestsResult, operatorsResult, plansResult] = await Promise.all([
      admin
        .from("plan_payment_requests")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(500),
      admin.from("operators").select("id, business_name, owner_name"),
      admin.from("subscription_plans").select("id, name"),
    ]);
    if (requestsResult.error) {
      throw new Error(requestsResult.error.message);
    }

    const operatorNameById = new Map(
      (operatorsResult.data ?? []).map((row) => [
        row.id,
        row.business_name || row.owner_name || "Unnamed operator",
      ]),
    );
    const planNameById = new Map(
      (plansResult.data ?? []).map((row) => [row.id, row.name]),
    );

    const monthStart = new Date(startOfUtcMonth()).getTime();
    const rows = requestsResult.data ?? [];
    const payments: AdminBillingPayment[] = rows
      .filter((row) => row.status === "success")
      .map((row) => ({
        id: row.id,
        operatorName:
          operatorNameById.get(row.operator_id) ?? "Unknown operator",
        planName: planNameById.get(row.plan_id) ?? "Deleted plan",
        billingCycle: row.billing_cycle,
        amountKes: row.amount_kes,
        mpesaReceipt: row.mpesa_receipt,
        phone: row.phone,
        paidAt: row.paid_at,
        createdAt: row.created_at,
      }));

    const summary: AdminBillingSummary = {
      totalCollectedKes: payments.reduce(
        (sum, payment) => sum + payment.amountKes,
        0,
      ),
      monthCollectedKes: payments
        .filter(
          (payment) =>
            new Date(payment.paidAt ?? payment.createdAt).getTime() >=
            monthStart,
        )
        .reduce((sum, payment) => sum + payment.amountKes, 0),
      successfulCount: payments.length,
      pendingCount: rows.filter((row) => row.status === "pending").length,
      payments,
    };

    return NextResponse.json(summary);
  } catch (cause) {
    return adminErrorResponse(cause);
  }
}
