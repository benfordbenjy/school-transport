import { NextResponse } from "next/server";
import { adminErrorResponse, requirePlatformAdmin } from "@/lib/admin-auth";
import type { SubscriptionPlanRow } from "@/types/database";

interface PlanBody {
  id?: string;
  name?: string;
  priceKes?: number;
  billingInterval?: string;
  maxChildren?: number;
  maxRoutes?: number;
  automatedSmsEnabled?: boolean;
  monthlySmsLimit?: number;
  monthlyPriceKes?: number;
  termlyPriceKes?: number;
  termDurationDays?: number;
  isActive?: boolean;
  isDefault?: boolean;
}

const VALID_INTERVALS = ["monthly", "termly", "yearly"];

export async function GET() {
  try {
    const { admin } = await requirePlatformAdmin();
    const { data, error } = await admin
      .from("subscription_plans")
      .select("*")
      .order("price_kes", { ascending: true });
    if (error) throw new Error(error.message);
    return NextResponse.json({ plans: data ?? [] });
  } catch (cause) {
    return adminErrorResponse(cause);
  }
}

export async function POST(request: Request) {
  try {
    const { admin } = await requirePlatformAdmin();
    const body = (await request.json().catch(() => ({}))) as PlanBody;
    if (!body.name?.trim()) {
      return NextResponse.json(
        { error: "Plan name is required." },
        { status: 400 },
      );
    }
    const billingInterval = body.billingInterval ?? "monthly";
    if (!VALID_INTERVALS.includes(billingInterval)) {
      return NextResponse.json(
        { error: "billingInterval must be monthly, termly or yearly." },
        { status: 400 },
      );
    }

    if (body.isDefault) {
      const { error: clearError } = await admin
        .from("subscription_plans")
        .update({ is_default: false })
        .eq("is_default", true);
      if (clearError) throw new Error(clearError.message);
    }

    const { data, error } = await admin
      .from("subscription_plans")
      .insert({
        name: body.name.trim(),
        price_kes: Math.max(0, Number(body.monthlyPriceKes ?? body.priceKes ?? 0)),
        monthly_price_kes: Math.max(
          0,
          Number(body.monthlyPriceKes ?? body.priceKes ?? 0),
        ),
        termly_price_kes: Math.max(0, Number(body.termlyPriceKes ?? 0)),
        term_duration_days: Math.max(
          1,
          Math.round(Number(body.termDurationDays ?? 100)),
        ),
        billing_interval: billingInterval,
        max_children: Math.max(0, Math.round(Number(body.maxChildren ?? 5))),
        max_routes: Math.max(0, Math.round(Number(body.maxRoutes ?? 1))),
        automated_sms_enabled: Boolean(body.automatedSmsEnabled),
        monthly_sms_limit: Math.max(
          0,
          Math.round(Number(body.monthlySmsLimit ?? 30)),
        ),
        is_active: body.isActive ?? true,
        is_default: body.isDefault ?? false,
      })
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return NextResponse.json({ plan: data });
  } catch (cause) {
    return adminErrorResponse(cause);
  }
}

export async function PATCH(request: Request) {
  try {
    const { admin } = await requirePlatformAdmin();
    const body = (await request.json().catch(() => ({}))) as PlanBody;
    if (!body.id) {
      return NextResponse.json({ error: "id is required." }, { status: 400 });
    }

    const updates: Partial<SubscriptionPlanRow> = {};
    if (body.name !== undefined) {
      if (!body.name.trim()) {
        return NextResponse.json(
          { error: "Plan name cannot be empty." },
          { status: 400 },
        );
      }
      updates.name = body.name.trim();
    }
    if (body.priceKes !== undefined) {
      updates.price_kes = Math.max(0, Number(body.priceKes));
    }
    if (body.monthlyPriceKes !== undefined) {
      updates.monthly_price_kes = Math.max(0, Number(body.monthlyPriceKes));
    }
    if (body.termlyPriceKes !== undefined) {
      updates.termly_price_kes = Math.max(0, Number(body.termlyPriceKes));
    }
    if (body.termDurationDays !== undefined) {
      updates.term_duration_days = Math.max(
        1,
        Math.round(Number(body.termDurationDays)),
      );
    }
    if (body.billingInterval !== undefined) {
      if (!VALID_INTERVALS.includes(body.billingInterval)) {
        return NextResponse.json(
          { error: "billingInterval must be monthly, termly or yearly." },
          { status: 400 },
        );
      }
      updates.billing_interval = body.billingInterval;
    }
    if (body.maxChildren !== undefined) {
      updates.max_children = Math.max(0, Math.round(Number(body.maxChildren)));
    }
    if (body.maxRoutes !== undefined) {
      updates.max_routes = Math.max(0, Math.round(Number(body.maxRoutes)));
    }
    if (body.automatedSmsEnabled !== undefined) {
      updates.automated_sms_enabled = body.automatedSmsEnabled;
    }
    if (body.monthlySmsLimit !== undefined) {
      updates.monthly_sms_limit = Math.max(
        0,
        Math.round(Number(body.monthlySmsLimit)),
      );
    }
    if (body.isActive !== undefined) {
      updates.is_active = body.isActive;
    }
    if (body.isDefault !== undefined) {
      if (body.isDefault) {
        const { error: clearError } = await admin
          .from("subscription_plans")
          .update({ is_default: false })
          .eq("is_default", true);
        if (clearError) throw new Error(clearError.message);
      }
      updates.is_default = body.isDefault;
    }

    const { data, error } = await admin
      .from("subscription_plans")
      .update(updates)
      .eq("id", body.id)
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return NextResponse.json({ plan: data });
  } catch (cause) {
    return adminErrorResponse(cause);
  }
}
