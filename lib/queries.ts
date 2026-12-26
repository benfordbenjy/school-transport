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
import { computeLedger, type LedgerPayment } from "@/lib/billing";
import type {
  ChildRow,
  Database,
  MpesaTransactionRow,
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

function shiftPeriod(period: string, months: number): string {
  const [year, month] = period.split("-").map(Number);
  const date = new Date(year, month - 1 + months, 1);
  return currentPeriod(date);
}

function periodsEndingAt(period: string, count: number): string[] {
  return Array.from({ length: count }, (_, index) =>
    shiftPeriod(period, -index),
  );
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

function buildChildRecords(records: OperatorRecords): ChildRecord[] {
  const parentById = new Map(records.parents.map((row) => [row.id, row]));
  const routeById = new Map(records.routes.map((row) => [row.id, row]));
  const paymentsByChild = new Map<string, LedgerPayment[]>();
  for (const payment of records.payments) {
    const entries = paymentsByChild.get(payment.child_id) ?? [];
    entries.push({ period: payment.period, paid_kes: payment.paid_kes });
    paymentsByChild.set(payment.child_id, entries);
  }

  return records.children
    .map((child) => {
      const parentRow = parentById.get(child.parent_id);
      if (!parentRow) return null;
      const route = child.route_id ? routeById.get(child.route_id) : undefined;
      const ledger = computeLedger({
        feeKes: child.monthly_fee_kes,
        nextDueDate: child.next_due_date,
        billingCycle: child.billing_cycle,
        enrolledAt: child.created_at,
        payments: paymentsByChild.get(child.id) ?? [],
      });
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
        paymentStatus: ledger.paymentStatus,
        balanceKes: ledger.balanceKes,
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

export interface MonthlyCollection {
  period: string;
  collectedKes: number;
  paymentCount: number;
}

export interface DashboardData {
  children: ChildRecord[];
  monthly: PeriodTotals;
  termly: PeriodTotals;
  history: MonthlyCollection[];
}

export async function getDashboardData(
  supabase: TypedSupabaseClient,
  operatorId: string,
  period?: string,
): Promise<DashboardData> {
  const records = await fetchOperatorRecords(supabase, operatorId);
  const children = buildChildRecords(records);
  const selected = period ?? currentPeriod();
  const isCurrent = selected === currentPeriod();
  const expectedKes = records.children.reduce(
    (sum, child) => sum + child.monthly_fee_kes,
    0,
  );
  const collectedFor = (periods: string[]) =>
    records.payments
      .filter((payment) => periods.includes(payment.period))
      .reduce((sum, payment) => sum + payment.paid_kes, 0);

  const monthlyCollected = collectedFor([selected]);
  const termlyCollected = collectedFor(periodsEndingAt(selected, 3));
  const overdueKes = isCurrent
    ? children
        .filter((child) => child.paymentStatus === "overdue")
        .reduce((sum, child) => sum + child.balanceKes, 0)
    : Math.max(0, expectedKes - monthlyCollected);

  const historyMap = new Map<
    string,
    { collectedKes: number; paymentCount: number }
  >();
  for (const payment of records.payments) {
    const entry = historyMap.get(payment.period) ?? {
      collectedKes: 0,
      paymentCount: 0,
    };
    entry.collectedKes += payment.paid_kes;
    entry.paymentCount += 1;
    historyMap.set(payment.period, entry);
  }
  const history: MonthlyCollection[] = periodsEndingAt(
    currentPeriod(),
    12,
  ).map((historyPeriod) => ({
    period: historyPeriod,
    ...(historyMap.get(historyPeriod) ?? {
      collectedKes: 0,
      paymentCount: 0,
    }),
  }));

  return {
    children,
    monthly: {
      expectedKes,
      collectedKes: monthlyCollected,
      overdueKes,
    },
    termly: {
      expectedKes: expectedKes * 3,
      collectedKes: termlyCollected,
      overdueKes,
    },
    history,
  };
}

export async function getMpesaInbox(
  supabase: TypedSupabaseClient,
  operatorId: string,
  limit = 12,
): Promise<MpesaTransactionRow[]> {
  const { data, error } = await supabase
    .from("mpesa_transactions")
    .select("*")
    .eq("operator_id", operatorId)
    .order("created_at", { ascending: false })
    .limit(limit);
  if (error) throw new Error(error.message);
  return data ?? [];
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
    errorCode: log.error_code,
    errorReason: log.error_reason,
    retryCount: log.retry_count,
    lastAttemptAt: log.last_attempt_at,
    createdAt: log.created_at,
    updatedAt: log.updated_at,
    parentName: log.parent_id
      ? (parentById.get(log.parent_id) ?? "Unknown parent")
      : "Unknown parent",
    childName: log.child_id ? (childById.get(log.child_id) ?? null) : null,
  }));
}

export async function getReminderLogs(
  supabase: TypedSupabaseClient,
  operatorId: string,
): Promise<SmsLogRow[]> {
  const { data, error } = await supabase
    .from("sms_logs")
    .select("*")
    .eq("operator_id", operatorId)
    .eq("kind", "overdue_reminder")
    .order("created_at", { ascending: false });
  if (error) throw new Error(error.message);
  return data ?? [];
}
