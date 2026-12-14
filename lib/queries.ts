import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  Child,
  ChildRecord,
  FollowUp,
  Parent,
  PaymentStatus,
  PeriodTotals,
  SmsLogWithRecipient,
} from "@/types";
import type {
  ChildRow,
  Database,
  OperatorRow,
  ParentRow,
  PaymentRow,
  RouteRow,
  SmsLogRow,
} from "@/types/database";

export type TypedSupabaseClient = SupabaseClient<Database>;

export function currentPeriod(date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

function lastPeriods(count: number): string[] {
  const now = new Date();
  return Array.from({ length: count }, (_, index) => {
    const date = new Date(now.getFullYear(), now.getMonth() - index, 1);
    return currentPeriod(date);
  });
}

export async function getCurrentOperator(
  supabase: TypedSupabaseClient,
): Promise<OperatorRow> {
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();
  if (userError || !user) {
    throw new Error(userError?.message ?? "You are not signed in.");
  }

  const { data, error } = await supabase
    .from("operators")
    .select("*")
    .eq("auth_user_id", user.id)
    .maybeSingle();
  if (error) throw new Error(error.message);
  if (data) return data;

  const { data: created, error: insertError } = await supabase
    .from("operators")
    .insert({
      auth_user_id: user.id,
      business_name:
        (user.user_metadata.business_name as string | undefined) ??
        "My Shuttle",
      owner_name:
        (user.user_metadata.owner_name as string | undefined) ?? "",
      phone: (user.user_metadata.phone as string | undefined) ?? null,
      email: user.email ?? "",
    })
    .select("*")
    .single();
  if (insertError) throw new Error(insertError.message);
  return created;
}

interface OperatorRecords {
  children: ChildRow[];
  parents: ParentRow[];
  routes: RouteRow[];
  payments: PaymentRow[];
}

async function fetchOperatorRecords(
  supabase: TypedSupabaseClient,
  operatorId: string,
): Promise<OperatorRecords> {
  const [childrenResult, parentsResult, routesResult, paymentsResult] =
    await Promise.all([
      supabase.from("children").select("*").eq("operator_id", operatorId),
      supabase.from("parents").select("*").eq("operator_id", operatorId),
      supabase.from("routes").select("*").eq("operator_id", operatorId),
      supabase.from("payments").select("*").eq("operator_id", operatorId),
    ]);

  const error =
    childrenResult.error ??
    parentsResult.error ??
    routesResult.error ??
    paymentsResult.error;
  if (error) throw new Error(error.message);

  return {
    children: childrenResult.data ?? [],
    parents: parentsResult.data ?? [],
    routes: routesResult.data ?? [],
    payments: paymentsResult.data ?? [],
  };
}

function toParent(row: ParentRow): Parent {
  return {
    id: row.id,
    operatorId: row.operator_id,
    fullName: row.full_name,
    phone: row.phone,
    email: row.email,
    notes: row.notes,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function deriveStatus(feeKes: number, paidKes: number): PaymentStatus {
  if (feeKes > 0 && paidKes >= feeKes) return "paid";
  if (paidKes > 0) return "partial";
  if (new Date().getDate() > 5) return "overdue";
  return "due_soon";
}

function buildChildRecords(records: OperatorRecords): ChildRecord[] {
  const period = currentPeriod();
  const parentById = new Map(records.parents.map((row) => [row.id, row]));
  const routeById = new Map(records.routes.map((row) => [row.id, row]));
  const paidByChild = new Map<string, number>();
  for (const payment of records.payments) {
    if (payment.period !== period) continue;
    paidByChild.set(
      payment.child_id,
      (paidByChild.get(payment.child_id) ?? 0) + payment.paid_kes,
    );
  }

  return records.children
    .map((child) => {
      const parentRow = parentById.get(child.parent_id);
      if (!parentRow) return null;
      const route = child.route_id ? routeById.get(child.route_id) : undefined;
      const paidKes = paidByChild.get(child.id) ?? 0;
      const base: Child = {
        id: child.id,
        operatorId: child.operator_id,
        parentId: child.parent_id,
        fullName: child.full_name,
        schoolName: child.school_name,
        grade: child.grade,
        routeId: child.route_id,
        pickupPoint: child.pickup_point,
        monthlyFeeKes: child.monthly_fee_kes,
        paymentCode: child.payment_code,
        billingCycle: child.billing_cycle,
        nextDueDate: child.next_due_date,
        active: child.active,
        createdAt: child.created_at,
        updatedAt: child.updated_at,
      };
      return {
        ...base,
        parent: toParent(parentRow),
        routeName: route?.name ?? null,
        vanRegistration: route?.van_registration ?? null,
        paymentStatus: deriveStatus(child.monthly_fee_kes, paidKes),
        balanceKes: Math.max(0, child.monthly_fee_kes - paidKes),
      } satisfies ChildRecord;
    })
    .filter((child): child is ChildRecord => child !== null)
    .sort((a, b) => a.fullName.localeCompare(b.fullName));
}

export async function getChildren(
  supabase: TypedSupabaseClient,
  operatorId: string,
): Promise<ChildRecord[]> {
  const records = await fetchOperatorRecords(supabase, operatorId);
  return buildChildRecords(records);
}

export function nextPaymentCode(
  existing: Array<{ paymentCode: string | null }>,
  offset = 0,
): string {
  const highest = existing.reduce((max, child) => {
    const match = child.paymentCode?.match(/^CH-(\d+)$/);
    return match ? Math.max(max, Number(match[1])) : max;
  }, 0);
  return `CH-${String(highest + 1 + offset).padStart(3, "0")}`;
}

export async function getParents(
  supabase: TypedSupabaseClient,
  operatorId: string,
): Promise<ParentRow[]> {
  const { data, error } = await supabase
    .from("parents")
    .select("*")
    .eq("operator_id", operatorId)
    .order("full_name", { ascending: true });
  if (error) throw new Error(error.message);
  return data ?? [];
}

export async function getRoutes(
  supabase: TypedSupabaseClient,
  operatorId: string,
): Promise<RouteRow[]> {
  const { data, error } = await supabase
    .from("routes")
    .select("*")
    .eq("operator_id", operatorId)
    .order("name", { ascending: true });
  if (error) throw new Error(error.message);
  return data ?? [];
}

export function buildFollowUps(children: ChildRecord[]): FollowUp[] {
  const order: Record<PaymentStatus, number> = {
    overdue: 0,
    partial: 1,
    due_soon: 2,
    pending: 3,
    paid: 4,
  };
  return children
    .filter((child) => child.balanceKes > 0)
    .sort(
      (a, b) =>
        order[a.paymentStatus] - order[b.paymentStatus] ||
        b.balanceKes - a.balanceKes,
    )
    .slice(0, 5)
    .map((child) => ({
      childId: child.id,
      childName: child.fullName,
      parentName: child.parent.fullName,
      phone: child.parent.phone,
      routeName: child.routeName ?? "Unassigned",
      balanceKes: child.balanceKes,
      status: child.paymentStatus,
    }));
}

export interface DashboardData {
  children: ChildRecord[];
  monthly: PeriodTotals;
  termly: PeriodTotals;
}

export async function getDashboardData(
  supabase: TypedSupabaseClient,
  operatorId: string,
): Promise<DashboardData> {
  const records = await fetchOperatorRecords(supabase, operatorId);
  const children = buildChildRecords(records);
  const expectedKes = records.children.reduce(
    (sum, child) => sum + child.monthly_fee_kes,
    0,
  );
  const monthPeriod = currentPeriod();
  const termPeriods = lastPeriods(3);
  const monthlyPaid = records.payments
    .filter((payment) => payment.period === monthPeriod)
    .reduce((sum, payment) => sum + payment.paid_kes, 0);
  const termlyPaid = records.payments
    .filter((payment) => termPeriods.includes(payment.period))
    .reduce((sum, payment) => sum + payment.paid_kes, 0);
  const overdueKes = children
    .filter((child) => child.paymentStatus === "overdue")
    .reduce((sum, child) => sum + child.balanceKes, 0);

  return {
    children,
    monthly: { expectedKes, collectedKes: monthlyPaid, overdueKes },
    termly: {
      expectedKes: expectedKes * 3,
      collectedKes: termlyPaid,
      overdueKes,
    },
  };
}

export async function getSmsLogs(
  supabase: TypedSupabaseClient,
  operatorId: string,
): Promise<SmsLogWithRecipient[]> {
  const [logsResult, parentsResult, childrenResult] = await Promise.all([
    supabase
      .from("sms_logs")
      .select("*")
      .eq("operator_id", operatorId)
      .order("created_at", { ascending: false }),
    supabase.from("parents").select("id, full_name").eq("operator_id", operatorId),
    supabase.from("children").select("id, full_name").eq("operator_id", operatorId),
  ]);

  const error =
    logsResult.error ?? parentsResult.error ?? childrenResult.error;
  if (error) throw new Error(error.message);

  const parentById = new Map(
    (parentsResult.data ?? []).map((row) => [row.id, row.full_name]),
  );
  const childById = new Map(
    (childrenResult.data ?? []).map((row) => [row.id, row.full_name]),
  );

  return (logsResult.data ?? []).map((log: SmsLogRow) => ({
    id: log.id,
    operatorId: log.operator_id,
    parentId: log.parent_id ?? "",
    childId: log.child_id,
    paymentId: log.payment_id,
    kind: log.kind,
    toPhone: log.to_phone,
    message: log.message,
    status: log.status,
    providerMessageId: log.provider_message_id,
    error: log.error,
    createdAt: log.created_at,
    parentName: log.parent_id
      ? (parentById.get(log.parent_id) ?? "Unknown parent")
      : "Unknown parent",
    childName: log.child_id ? (childById.get(log.child_id) ?? null) : null,
  }));
}
