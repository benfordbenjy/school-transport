import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { hashPin } from "@/lib/pins";

interface PinBody {
  routeId?: string;
  pin?: string | null;
}

export async function POST(request: Request) {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  }

  const body = (await request.json().catch(() => ({}))) as PinBody;
  if (!body.routeId) {
    return NextResponse.json(
      { error: "routeId is required." },
      { status: 400 },
    );
  }

  const pin = body.pin?.trim() ?? "";
  if (pin && !/^\d{4}$/.test(pin)) {
    return NextResponse.json(
      { error: "The PIN must be exactly 4 digits." },
      { status: 400 },
    );
  }

  const { data: operator } = await supabase
    .from("operators")
    .select("id")
    .eq("auth_user_id", user.id)
    .maybeSingle();
  if (!operator) {
    return NextResponse.json(
      { error: "Operator profile not found." },
      { status: 404 },
    );
  }

  const { data: route } = await supabase
    .from("routes")
    .select("id")
    .eq("id", body.routeId)
    .eq("operator_id", operator.id)
    .maybeSingle();
  if (!route) {
    return NextResponse.json({ error: "Route not found." }, { status: 404 });
  }

  const { error } = await supabase
    .from("routes")
    .update({ staff_pin_hash: pin ? hashPin(pin) : null })
    .eq("id", route.id);
  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true, pinSet: Boolean(pin) });
}
