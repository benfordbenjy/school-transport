import type { SupabaseClient } from "@supabase/supabase-js";
import type {
  ChildRow,
  Database,
  PaymentRequestStatus,
} from "@/types/database";
import { computeLedger } from "@/lib/billing";

export interface C2bConfirmationPayload {
  TransactionType?: string;
  TransID: string;
  TransTime: string;
  TransAmount: string;
  BusinessShortCode: string;
  BillRefNumber?: string;
  InvoiceNumber?: string;
  OrgAccountBalance?: string;
  MSISDN: string;
  FirstName?: string;
  MiddleName?: string;
  LastName?: string;
}

export type C2bValidationPayload = C2bConfirmationPayload;

export interface C2bConfirmationResponse {
  ResultCode: number;
  ResultDesc: string;
}

export interface StkCallbackMetadataItem {
  Name: string;
  Value?: string | number;
}

export interface StkCallbackPayload {
  Body: {
    stkCallback: {
      MerchantRequestID: string;
      CheckoutRequestID: string;
      ResultCode: number;
      ResultDesc: string;
      CallbackMetadata?: { Item: StkCallbackMetadataItem[] };
    };
  };
}

export interface MpesaCallbackResponse {
  ResultCode: number;
  ResultDesc: string;
}

export interface MpesaAllocation {
  status: "allocated" | "unallocated";
  matchedBy: "child_code" | "phone" | null;
  operatorId: string | null;
  parentId: string | null;
  childId: string | null;
  childName: string | null;
  reason: string | null;
}

type MpesaClient = SupabaseClient<Database>;

function unallocated(reason: string): MpesaAllocation {
  return {
    status: "unallocated",
    matchedBy: null,
    operatorId: null,
    parentId: null,
    childId: null,
    childName: null,
    reason,
  };
}

function allocatedFromChild(
  child: ChildRow,
  matchedBy: "child_code" | "phone",
): MpesaAllocation {
  return {
    status: "allocated",
    matchedBy,
    operatorId: child.operator_id,
    parentId: child.parent_id,
    childId: child.id,
    childName: child.full_name,
    reason: null,
  };
}

async function findByPhone(
  client: MpesaClient,
  phone: string,
): Promise<MpesaAllocation | null> {
  const digits = phone.replace(/\D/g, "");
  if (!digits) return null;
  const normalized = digits.startsWith("254")
    ? digits
    : digits.startsWith("0")
      ? `254${digits.slice(1)}`
      : digits.length === 9
        ? `254${digits}`
        : digits;
  const candidates = [normalized, `+${normalized}`, `0${normalized.slice(3)}`];

  const { data: parent, error } = await client
    .from("parents")
    .select("*")
    .in("phone", candidates)
    .limit(1)
    .maybeSingle();
  if (error || !parent) return null;

  const { data: children } = await client
    .from("children")
    .select("*")
    .eq("parent_id", parent.id);
  if (!children || children.length === 0) return null;

  const { data: payments } = await client
    .from("payments")
    .select("child_id, period, paid_kes")
    .in(
      "child_id",
      children.map((child) => child.id),
    );

  let bestChild = children[0];
  let bestBalance = -1;
  for (const child of children) {
    const ledger = computeLedger({
      feeKes: child.monthly_fee_kes,
      nextDueDate: child.next_due_date,
      billingCycle: child.billing_cycle,
      enrolledAt: child.created_at,
      payments: (payments ?? [])
        .filter((payment) => payment.child_id === child.id)
        .map((payment) => ({
          period: payment.period,
          paid_kes: payment.paid_kes,
        })),
    });
    if (ledger.balanceKes > bestBalance) {
      bestBalance = ledger.balanceKes;
      bestChild = child;
    }
  }

  return allocatedFromChild(bestChild, "phone");
}

export async function allocateMpesaPayment(
  client: MpesaClient,
  input: { accountReference?: string | null; phone?: string | null },
): Promise<MpesaAllocation> {
  const reference = input.accountReference?.trim();

  if (reference) {
    const { data: child } = await client
      .from("children")
      .select("*")
      .eq("payment_code", reference.toUpperCase())
      .limit(1)
      .maybeSingle();
    if (child) return allocatedFromChild(child, "child_code");

    if (/^(\+?254|0)\d{9}$/.test(reference.replace(/[\s-]/g, ""))) {
      const byReferencePhone = await findByPhone(client, reference);
      if (byReferencePhone) return byReferencePhone;
    }
  }

  if (input.phone) {
    const byPhone = await findByPhone(client, input.phone);
    if (byPhone) return byPhone;
  }

  return unallocated(
    reference
      ? `No child or parent matched "${reference}".`
      : "No child or parent matched this payment.",
  );
}

export interface StkInitInput {
  childId: string;
  amountKes: number;
  methodId?: string;
}

export interface StkInitResponse {
  id: string;
  status: PaymentRequestStatus;
  amountKes: number;
  phone: string;
  checkoutRequestId: string | null;
  customerMessage: string | null;
}

export interface DarajaStkResponse {
  MerchantRequestID?: string;
  CheckoutRequestID?: string;
  ResponseCode?: string;
  ResponseDescription?: string;
  CustomerMessage?: string;
  requestId?: string;
  errorCode?: string;
  errorMessage?: string;
}

export function darajaTimestamp(date = new Date()): string {
  const shifted = new Date(date.getTime() + 3 * 3600_000);
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${shifted.getUTCFullYear()}${pad(shifted.getUTCMonth() + 1)}${pad(
    shifted.getUTCDate(),
  )}${pad(shifted.getUTCHours())}${pad(shifted.getUTCMinutes())}${pad(
    shifted.getUTCSeconds(),
  )}`;
}

export function paymentRequestStatusFromResultCode(
  resultCode: number,
): PaymentRequestStatus {
  if (resultCode === 0) return "success";
  if (resultCode === 1032) return "cancelled";
  if (resultCode === 1037) return "timeout";
  return "failed";
}

export interface RegisterCallbacksResult {
  ok: boolean;
  environment: "sandbox" | "production";
  endpoint: string;
  shortcode: string;
  confirmationUrl: string;
  validationUrl: string;
  response: Record<string, unknown> | null;
  error: string | null;
}

export async function findOperatorIdByShortcode(
  client: MpesaClient,
  shortcode: string,
): Promise<string | null> {
  if (!shortcode) return null;
  const [byPaybill, byTill, byStore] = await Promise.all([
    client
      .from("payment_methods")
      .select("operator_id")
      .eq("paybill_number", shortcode)
      .limit(1)
      .maybeSingle(),
    client
      .from("payment_methods")
      .select("operator_id")
      .eq("till_number", shortcode)
      .limit(1)
      .maybeSingle(),
    client
      .from("payment_methods")
      .select("operator_id")
      .eq("store_shortcode", shortcode)
      .limit(1)
      .maybeSingle(),
  ]);
  return (
    byPaybill.data?.operator_id ??
    byTill.data?.operator_id ??
    byStore.data?.operator_id ??
    null
  );
}

export function isCallbackAuthorized(url: URL): boolean {
  const secret = process.env.MPESA_CALLBACK_SECRET;
  if (!secret) return false;
  return url.searchParams.get("key") === secret;
}

export function generateReceiptCode(): string {
  return crypto.randomUUID().replace(/-/g, "").slice(0, 10).toUpperCase();
}

export function callbackMetadataValue(
  items: StkCallbackMetadataItem[] | undefined,
  name: string,
): string | number | undefined {
  return items?.find((item) => item.Name === name)?.Value;
}
