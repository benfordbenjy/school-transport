import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  Database,
  OperatorRow,
  SubscriptionPlanRow,
} from "@/types/database";
import { resolvePlanAccess, type PlanAccess } from "@/lib/plan";

export async function getOperatorAccess(
  client: SupabaseClient<Database>,
  operator: OperatorRow,
): Promise<PlanAccess> {
  let plan: SubscriptionPlanRow | null = null;
  if (operator.plan_id) {
    const { data } = await client
      .from("subscription_plans")
      .select("*")
      .eq("id", operator.plan_id)
      .maybeSingle();
    plan = data;
  }
  return resolvePlanAccess(operator, plan);
}
