import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { sendHashbackSms } from "@/lib/hashback";
import { currentPeriod } from "@/lib/queries";
import { formatKes } from "@/lib/format";

interface ReminderBody {
  childId?: string;
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const body = (await request.json().catch(() => ({}))) as ReminderBody;
  if (!body.childId) {
    return NextResponse.json(
      { error: "childId is required." },
      { status: 400 },
    );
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

  const { data: child, error: childError } = await supabase
    .from("children")
    .select("*")
    .eq("id", body.childId)
    .single();
  if (childError || !child) {
    return NextResponse.json({ error: "Child not found." }, { status: 404 });
  }

  const { data: parent, error: parentError } = await supabase
    .from("parents")
    .select("*")
    .eq("id", child.parent_id)
    .single();
  if (parentError || !parent) {
    return NextResponse.json(
      { error: "Parent contact not found." },
      { status: 404 },
    );
  }

  const { data: payments } = await supabase
    .from("payments")
    .select("paid_kes")
    .eq("child_id", child.id)
    .eq("period", currentPeriod());
  const paidKes = (payments ?? []).reduce(
    (sum, payment) => sum + payment.paid_kes,
    0,
  );
  const balanceKes = Math.max(0, child.monthly_fee_kes - paidKes);

  const { data: method } = await supabase
    .from("payment_methods")
    .select("*")
    .eq("operator_id", operator.id)
    .eq("is_active", true)
    .order("is_default", { ascending: false })
    .limit(1)
    .maybeSingle();

  const childCode = `${child.full_name.split(" ")[0]?.toUpperCase() ?? "CHILD"}-${child.id.slice(0, 2).toUpperCase()}`;
  const instruction = method
    ? method.kind === "paybill"
      ? `Pay via Paybill ${method.paybill_number ?? ""}, acct ${
          method.paybill_account_rule === "parent_phone"
            ? parent.phone.replace(/\D/g, "")
            : childCode
        }.`
      : `Pay via Buy Goods Till ${method.till_number ?? ""}.`
    : "Contact us for payment details.";

  const message = `Habari ${parent.full_name.split(" ")[0]}, ${child.full_name}'s transport balance is ${formatKes(balanceKes)}. ${instruction} Asante, ${operator.business_name}.`;

  try {
    const result = await sendHashbackSms(supabase, {
      operatorId: operator.id,
      parentId: parent.id,
      childId: child.id,
      kind: "overdue_reminder",
      to: parent.phone,
      message,
      senderId: operator.sender_id,
    });
    return NextResponse.json(result);
  } catch (cause) {
    return NextResponse.json(
      {
        error:
          cause instanceof Error
            ? cause.message
            : "Could not send the reminder.",
      },
      { status: 500 },
    );
  }
}
