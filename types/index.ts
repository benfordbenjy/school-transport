export type PaymentStatus = "pending" | "partial" | "due_soon" | "paid" | "overdue";

export type PaymentChannel = "mpesa" | "cash" | "bank_transfer";

export type MpesaStatus = "pending" | "completed" | "failed" | "cancelled";

export type SmsStatus =
  | "queued"
  | "sent"
  | "delivered"
  | "failed"
  | "blocked_no_provider"
  | "blocked_quota"
  | "blocked_no_credits"
  | "simulated_sandbox";

export type SmsKind = "overdue_reminder" | "payment_receipt";

export type HashbackMode = "sandbox" | "live";

export interface Operator {
  id: string;
  authUserId: string;
  businessName: string;
  ownerName: string;
  phone: string | null;
  email: string;
  county: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface OperatorSession {
  operator: Operator;
  email: string;
}

export interface Parent {
  id: string;
  operatorId: string;
  fullName: string;
  phone: string;
  email: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Child {
  id: string;
  operatorId: string;
  parentId: string;
  fullName: string;
  schoolName: string;
  grade: string | null;
  routeId: string | null;
  pickupPoint: string | null;
  monthlyFeeKes: number;
  paymentCode: string | null;
  billingCycle: "monthly" | "termly";
  nextDueDate: string | null;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Route {
  id: string;
  operatorId: string;
  name: string;
  stops: string[];
  vehicleId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Vehicle {
  id: string;
  operatorId: string;
  registration: string;
  capacity: number;
  driverName: string | null;
  driverPhone: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface Payment {
  id: string;
  operatorId: string;
  parentId: string;
  childId: string;
  period: string;
  amountKes: number;
  paidKes: number;
  status: PaymentStatus;
  channel: PaymentChannel;
  mpesaReceipt: string | null;
  dueDate: string;
  paidAt: string | null;
  notes: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface MpesaTransaction {
  id: string;
  operatorId: string;
  parentId: string;
  childId: string | null;
  paymentId: string | null;
  amountKes: number;
  phone: string;
  receiptNumber: string | null;
  checkoutRequestId: string | null;
  status: MpesaStatus;
  createdAt: string;
  updatedAt: string;
}

export interface SmsLog {
  id: string;
  operatorId: string;
  parentId: string;
  childId: string | null;
  paymentId: string | null;
  kind: SmsKind;
  toPhone: string;
  message: string;
  status: SmsStatus;
  providerMessageId: string | null;
  error: string | null;
  errorCode: string | null;
  errorReason: string | null;
  retryCount: number;
  lastAttemptAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface DashboardSummary {
  totalChildren: number;
  totalParents: number;
  collectedKes: number;
  outstandingKes: number;
  overdueCount: number;
  dueSoonCount: number;
}

export interface ApiError {
  error: string;
}

export interface Paginated<T> {
  data: T[];
  page: number;
  pageSize: number;
  total: number;
}

export type NavKey = "home" | "children" | "sms_logs" | "settings";

export interface PeriodTotals {
  expectedKes: number;
  collectedKes: number;
  overdueKes: number;
}

export interface FollowUp {
  childId: string;
  childName: string;
  parentName: string;
  phone: string;
  routeName: string;
  balanceKes: number;
  status: PaymentStatus;
}

export interface ChildRecord extends Child {
  parent: Parent;
  routeName: string | null;
  vanRegistration: string | null;
  paymentStatus: PaymentStatus;
  balanceKes: number;
}

export interface SmsLogWithRecipient extends SmsLog {
  parentName: string;
  childName: string | null;
}

export interface MpesaSettings {
  paybillNumber: string;
  paybillAccount: string;
  tillNumber: string;
}

export interface HashbackSettings {
  senderId: string;
  creditBalance: number;
  overdueReminders: boolean;
  paymentReceipts: boolean;
}

export interface AdminBillingPayment {
  id: string;
  operatorName: string;
  planName: string;
  billingCycle: "monthly" | "termly";
  amountKes: number;
  mpesaReceipt: string | null;
  phone: string;
  paidAt: string | null;
  createdAt: string;
}

export interface AdminBillingSummary {
  totalCollectedKes: number;
  monthCollectedKes: number;
  successfulCount: number;
  pendingCount: number;
  payments: AdminBillingPayment[];
}

export interface AdminHashbackCredit {
  available: boolean;
  balanceKes?: number;
  units?: number;
  message?: string;
}

export interface AdminOverview {
  totalOperators: number;
  activeAccounts: number;
  trialAccounts: number;
  expiredAccounts: number;
  totalChildren: number;
  totalSms: number;
  hashbackCredit: AdminHashbackCredit;
  smsProviderConnected: boolean;
}

export interface AdminOperatorSummary {
  id: string;
  businessName: string;
  ownerName: string;
  phone: string | null;
  email: string;
  planId: string | null;
  planName: string | null;
  status: "trial" | "active" | "past_due" | "suspended";
  trialEndsAt: string | null;
  billingCycle: "trial" | "monthly" | "termly";
  subscriptionExpiresAt: string | null;
  daysRemaining: number;
  childrenCount: number;
  smsUsed: number;
  smsLimit: number;
  upgradePlanName: string | null;
  upgradeRequestedAt: string | null;
  createdAt: string;
}

export interface AdminPlan {
  id: string;
  name: string;
  priceKes: number;
  billingInterval: string;
  maxChildren: number;
  maxRoutes: number;
  automatedSmsEnabled: boolean;
  monthlySmsLimit: number;
  monthlyPriceKes: number;
  termlyPriceKes: number;
  termDurationDays: number;
  isActive: boolean;
  isDefault: boolean;
}

export type AdminOperatorAction =
  | "change_plan"
  | "extend_trial"
  | "suspend"
  | "activate"
  | "activate_monthly"
  | "activate_termly"
  | "set_expiry";

export type PickupChildStatus = "CLEARED" | "PARTIAL" | "OVERDUE";

export interface PickupChild {
  id: string;
  fullName: string;
  schoolName: string;
  grade: string | null;
  status: PickupChildStatus;
  pickedUp: boolean;
}

export type PickupAction = "roster" | "toggle" | "remind";

export interface PickupRequestBody {
  action: PickupAction;
  pin?: string;
  childId?: string;
}

export interface PickupReminderResult {
  childName: string;
  status: "sent" | "failed";
  message?: string;
}

export type PickupResponse =
  | { status: "locked"; routeName: string }
  | { status: "not_found" }
  | { status: "error"; message: string }
  | {
      status: "ready";
      routeName: string;
      vanRegistration: string | null;
      children: PickupChild[];
      pickedCount: number;
      reminder?: PickupReminderResult;
    };
