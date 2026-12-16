import { NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database, RouteRow } from "@/types/database";
import type { PickupChild, PickupRequestBody, PickupResponse } from "@/types";
import { computeLedger } from "@/lib/billing";
import { sendHashbackSms } from "@/lib/hashback";
import { verifyPin } from "@/lib/pins";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import {
  ON_DEMAND_REMINDER_TEMPLATE,
  buildPaymentInstructions,
  childPaymentCode,
  renderReminderTemplate,
} from "@/lib/reminder-templates";

type ReadyResponse = Extract<PickupResponse, { status: "ready" }>;

function nairobiToday(): string {
  return new Date(Date.now() + 3 * 3600_000).toISOString().slice(0, 10);
}

async function buildRoster(
  client: SupabaseClient<Database>,
  route: RouteRow,
): Promise<ReadyResponse> {
  const [childrenResult, paymentsResult, pickupResult] = await Promise.all([
    client
      .from("children")
      .select("*")
      .eq("route_id", route.id)
      .eq("active", true)
      .order("full_name", { ascending: true }),
    client
      .from("payments")
      .select("child_id, period, paid_kes")
      .eq("operator_id", route.operator_id),
    client
      .from("pickup_events")
      .select("child_id")
      .eq("operator_id", route.operator_id)
      .eq("picked_up_on", nairobiToday()),
  ]);

  const error =
    childrenResult.error ?? paymentsResult.error ?? pickupResult.error;
  if (error) throw new Error(error.message);

  const childIds = new Set(
    (childrenResult.data ?? []).map((child) => child.id),
  );

  const paymentsByChild = new Map<
    string,
    Array<{ period: string; paid_kes: number }>
  >();
  for (const payment of paymentsResult.data ?? []) {
    if (!childIds.has(payment.child_id)) continue;
    const list = paymentsByChild.get(payment.child_id) ?? [];
    list.push({ period: payment.period, paid_kes: payment.paid_kes });
    paymentsByChild.set(payment.child_id, list);
  }

  const pickedUp = new Set(
    (pickupResult.data ?? []).map((event) => event.child_id),
  );

  const children: PickupChild[] = (childrenResult.data ?? []).map((child) => {
    const ledger = computeLedger({
      feeKes: child.monthly_fee_kes,
      nextDueDate: child.next_due_date,
      billingCycle: child.billing_cycle,
      enrolledAt: child.created_at,
      payments: paymentsByChild.get(child.id) ?? [],
    });
    const status: PickupChild["status"] =
      ledger.balanceKes === 0
        ? "CLEARED"
        : ledger.status === "OVERDUE"
          ? "OVERDUE"
          : "PARTIAL";
    return {
      id: child.id,
      fullName: child.full_name,
      schoolName: child.school_name,
      grade: child.grade,
      status,
      pickedUp: pickedUp.has(child.id),
    };
  });

  return {
    status: "ready",
    routeName: route.name,
    vanRegistration: route.van_registration,
    children,
    pickedCount: children.filter((child) => child.pickedUp).length,
  };
}

export async function POST(
  request: Request,
  context: { params: Promise<{ routeId: string }> },
) {
  const { routeId } = await context.params;
  const isUuid =
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(
      routeId,
    );
  if (!isUuid) {
    return NextResponse.json(
      { status: "not_found" } satisfies PickupResponse,
      { status: 404 },
    );
  }

  const body = (await request.json().catch(() => ({}))) as PickupRequestBody;
  const action = body.action ?? "roster";

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  let client: SupabaseClient<Database>;
  if (user) {
    client = supabase;
  } else {
    try {
      client = createAdminClient();
    } catch {
      return NextResponse.json(
        {
          status: "error",
          message:
            "Staff access is not configured yet. Ask the operator to add SUPABASE_SERVICE_ROLE_KEY.",
        } satisfies PickupResponse,
        { status: 503 },
      );
    }
  }

  const { data: route, error: routeError } = await client
    .from("routes")
    .select("*")
    .eq("id", routeId)
    .maybeSingle();
  if (routeError) {
    return NextResponse.json(
      { status: "error", message: routeError.message } satisfies PickupResponse,
      { status: 500 },
    );
  }
  if (!route) {
    return NextResponse.json(
      { status: "not_found" } satisfies PickupResponse,
      { status: 404 },
    );
  }

  if (
    !user &&
    route.staff_pin_hash &&
    !verifyPin(body.pin ?? "", route.staff_pin_hash)
  ) {
    await new Promise((resolve) => setTimeout(resolve, 400));
    return NextResponse.json(
      { status: "locked", routeName: route.name } satisfies PickupResponse,
      { status: 401 },
    );
  }

  try {
    if (action === "toggle") {
      if (!body.childId) {
        return NextResponse.json(
          {
            status: "error",
            message: "childId is required.",
          } satisfies PickupResponse,
          { status: 400 },
        );
      }
      const { data: child } = await client
        .from("children")
        .select("id")
        .eq("id", body.childId)
        .eq("route_id", route.id)
        .maybeSingle();
      if (!child) {
        return NextResponse.json(
          {
            status: "error",
            message: "Child is not on this route.",
          } satisfies PickupResponse,
          { status: 404 },
        );
      }

      const { data: existing } = await client
        .from("pickup_events")
        .select("id")
        .eq("child_id", child.id)
        .eq("picked_up_on", nairobiToday())
        .maybeSingle();

      if (existing) {
        const { error } = await client
          .from("pickup_events")
          .delete()
          .eq("id", existing.id);
        if (error) throw new Error(error.message);
      } else {
        const { error } = await client.from("pickup_events").insert({
          operator_id: route.operator_id,
          route_id: route.id,
          child_id: child.id,
        });
        if (error) throw new Error(error.message);
      }

      return NextResponse.json(await buildRoster(client, route));
    }

    if (action === "remind") {
      if (!body.childId) {
        return NextResponse.json(
          {
            status: "error",
            message: "childId is required.",
          } satisfies PickupResponse,
          { status: 400 },
        );
      }
      const { data: child } = await client
        .from("children")
        .select("*")
        .eq("id", body.childId)
        .eq("route_id", route.id)
        .maybeSingle();
      if (!child) {
        return NextResponse.json(
          {
            status: "error",
            message: "Child is not on this route.",
          } satisfies PickupResponse,
          { status: 404 },
        );
      }

      const [{ data: parent }, { data: operator }, { data: payments }] =
        await Promise.all([
          client.from("parents").select("*").eq("id", child.parent_id).single(),
          client
            .from("operators")
            .select("*")
            .eq("id", route.operator_id)
            .single(),
          client
            .from("payments")
            .select("period, paid_kes")
            .eq("child_id", child.id),
        ]);
      if (!parent || !operator) {
        throw new Error("Parent or operator record is missing.");
      }

      const ledger = computeLedger({
        feeKes: child.monthly_fee_kes,
        nextDueDate: child.next_due_date,
        billingCycle: child.billing_cycle,
        enrolledAt: child.created_at,
        payments: payments ?? [],
      });

      const { data: methods } = await client
        .from("payment_methods")
        .select("*")
        .eq("operator_id", route.operator_id)
        .eq("is_active", true)
        .order("is_default", { ascending: false })
        .limit(1);
      const method = methods?.[0] ?? null;

      const message = renderReminderTemplate(ON_DEMAND_REMINDER_TEMPLATE, {
        parentName: parent.full_name,
        childName: child.full_name,
        amountDueKes: ledger.balanceKes,
        dueDate: child.next_due_date,
        paymentInstructions: buildPaymentInstructions(
          method,
          childPaymentCode(child),
          parent.phone,
        ),
        shuttleName: operator.business_name,
      });

      const roster = await buildRoster(client, route);
      try {
        const sendResult = await sendHashbackSms(client, {
          operatorId: route.operator_id,
          parentId: parent.id,
          childId: child.id,
          kind: "overdue_reminder",
          to: parent.phone,
          message,
          senderId: operator.sender_id,
        });
        if (sendResult.code) {
          return NextResponse.json({
            ...roster,
            reminder: {
              childName: child.full_name,
              status: "failed",
              message:
                sendResult.code === "SUBSCRIPTION_INACTIVE"
                  ? "Your subscription is inactive or expired."
                  : `Monthly SMS limit reached (${sendResult.used}/${sendResult.limit}).`,
            },
          } satisfies PickupResponse);
        }
        return NextResponse.json({
          ...roster,
          reminder: { childName: child.full_name, status: "sent" },
        } satisfies PickupResponse);
      } catch (cause) {
        return NextResponse.json({
          ...roster,
          reminder: {
            childName: child.full_name,
            status: "failed",
            message:
              cause instanceof Error ? cause.message : "The SMS could not be sent.",
          },
        } satisfies PickupResponse);
      }
    }

    return NextResponse.json(await buildRoster(client, route));
  } catch (cause) {
    return NextResponse.json(
      {
        status: "error",
        message:
          cause instanceof Error ? cause.message : "Something went wrong.",
      } satisfies PickupResponse,
      { status: 500 },
    );
  }
}
