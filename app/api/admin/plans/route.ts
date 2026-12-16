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
  isActive?: boolean;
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

    const { data, error } = await admin
      .from("subscription_plans")
      .insert({
        name: body.name.trim(),
        price_kes: Math.max(0, Number(body.priceKes ?? 0)),
        billing_interval: billingInterval,
        max_children: Math.max(0, Math.round(Number(body.maxChildren ?? 5))),
        max_routes: Math.max(0, Math.round(Number(body.maxRoutes ?? 1))),
        automated_sms_enabled: Boolean(body.automatedSmsEnabled),
        monthly_sms_limit: Math.max(
          0,
          Math.round(Number(body.monthlySmsLimit ?? 30)),
        ),
        is_active: body.isActive ?? true,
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
