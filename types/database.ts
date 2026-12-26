export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

type InsertOf<Row, Optional extends keyof Row> = Omit<Row, Optional> &
  Partial<Pick<Row, Optional>>;

export type PaymentMethodKind = "paybill" | "till";

export type BillingCycle = "monthly" | "termly";

export type OperatorSubscriptionStatus =
  | "trial"
  | "active"
  | "past_due"
  | "suspended";

export type OperatorBillingCycle = "trial" | "monthly" | "termly";

export type PaidBillingCycle = "monthly" | "termly";

export type ReminderTrigger =
  | "five_days_before"
  | "on_due_date"
  | "three_days_overdue"
  | "seven_days_overdue";

export type PaybillAccountRule = "child_code" | "parent_phone";

export type PaymentStatus =
  | "pending"
  | "partial"
  | "due_soon"
  | "paid"
  | "overdue";

export type OperatorRow = {
  id: string;
  auth_user_id: string;
  business_name: string;
  owner_name: string;
  phone: string | null;
  email: string;
  county: string | null;
  sender_id: string | null;
  expected_monthly_kes: number;
  expected_termly_kes: number;
  plan_id: string | null;
  subscription_status: OperatorSubscriptionStatus;
  trial_ends_at: string | null;
  billing_cycle: OperatorBillingCycle;
  subscription_expires_at: string | null;
  upgrade_request_plan_id: string | null;
  upgrade_requested_at: string | null;
  overdue_reminders_enabled: boolean;
  payment_receipts_enabled: boolean;
  created_at: string;
  updated_at: string;
}

export type SubscriptionPlanRow = {
  id: string;
  name: string;
  price_kes: number;
  billing_interval: string;
  max_children: number;
  max_routes: number;
  automated_sms_enabled: boolean;
  monthly_sms_limit: number;
  monthly_price_kes: number;
  termly_price_kes: number;
  term_duration_days: number;
  is_active: boolean;
  is_default: boolean;
  created_at: string;
  updated_at: string;
}

export type PlatformAdminRow = {
  user_id: string;
  email: string;
  created_at: string;
}

export type PlatformSettingsRow = {
  id: number;
  trial_days: number;
  updated_at: string;
}

export type PaymentMethodRow = {
  id: string;
  operator_id: string;
  kind: PaymentMethodKind;
  paybill_number: string | null;
  paybill_account_rule: PaybillAccountRule | null;
  till_number: string | null;
  store_shortcode: string | null;
  daraja_consumer_key: string | null;
  daraja_consumer_secret: string | null;
  daraja_passkey: string | null;
  is_active: boolean;
  is_default: boolean;
  created_at: string;
  updated_at: string;
}

export type RouteRow = {
  id: string;
  operator_id: string;
  name: string;
  stops: string[];
  van_registration: string | null;
  driver_name: string | null;
  driver_phone: string | null;
  matron_name: string | null;
  matron_phone: string | null;
  staff_pin_hash: string | null;
  created_at: string;
  updated_at: string;
}

export type ParentRow = {
  id: string;
  operator_id: string;
  full_name: string;
  phone: string;
  email: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export type ChildRow = {
  id: string;
  operator_id: string;
  parent_id: string;
  route_id: string | null;
  full_name: string;
  school_name: string;
  grade: string | null;
  pickup_point: string | null;
  monthly_fee_kes: number;
  payment_code: string | null;
  billing_cycle: BillingCycle;
  next_due_date: string | null;
  active: boolean;
  created_at: string;
  updated_at: string;
}

export type PaymentRow = {
  id: string;
  operator_id: string;
  parent_id: string;
  child_id: string;
  period: string;
  amount_kes: number;
  paid_kes: number;
  status: PaymentStatus;
  channel: "mpesa" | "cash" | "bank_transfer";
  mpesa_receipt: string | null;
  due_date: string;
  paid_at: string | null;
  notes: string | null;
  created_at: string;
  updated_at: string;
}

export type ReminderRuleRow = {
  id: string;
  operator_id: string;
  trigger_type: ReminderTrigger;
  enabled: boolean;
  template: string;
  created_at: string;
  updated_at: string;
}

export type PickupEventRow = {
  id: string;
  operator_id: string;
  route_id: string | null;
  child_id: string;
  picked_up_on: string;
  picked_up_at: string;
}

export type PaymentRequestStatus =
  | "pending"
  | "success"
  | "failed"
  | "cancelled"
  | "timeout";

export type PaymentRequestRow = {
  id: string;
  operator_id: string;
  parent_id: string | null;
  child_id: string | null;
  method_id: string | null;
  checkout_request_id: string | null;
  merchant_request_id: string | null;
  amount_kes: number;
  phone: string;
  status: PaymentRequestStatus;
  result_code: number | null;
  result_desc: string | null;
  mpesa_receipt: string | null;
  payment_id: string | null;
  created_at: string;
  updated_at: string;
}

export type PlanPaymentRequestStatus =
  | "pending"
  | "success"
  | "failed"
  | "cancelled"
  | "timeout";

export type PlanPaymentRequestRow = {
  id: string;
  operator_id: string;
  plan_id: string;
  checkout_request_id: string | null;
  merchant_request_id: string | null;
  amount_kes: number;
  phone: string;
  billing_cycle: PaidBillingCycle;
  status: PlanPaymentRequestStatus;
  result_code: number | null;
  result_desc: string | null;
  mpesa_receipt: string | null;
  paid_at: string | null;
  created_at: string;
  updated_at: string;
}

export type MpesaTransactionRow = {
  id: string;
  operator_id: string | null;
  parent_id: string | null;
  child_id: string | null;
  payment_id: string | null;
  source: "c2b_confirmation" | "c2b_validation";
  amount_kes: number | null;
  phone: string | null;
  receipt_number: string | null;
  account_reference: string | null;
  allocation_status: "received" | "allocated" | "unallocated" | "failed";
  note: string | null;
  raw_payload: Json;
  created_at: string;
}

export type SmsLogRow = {
  id: string;
  operator_id: string;
  parent_id: string | null;
  child_id: string | null;
  payment_id: string | null;
  kind: "overdue_reminder" | "payment_receipt";
  to_phone: string;
  message: string;
  status:
    | "queued"
    | "sent"
    | "delivered"
    | "failed"
    | "blocked_no_provider"
    | "blocked_quota"
    | "blocked_no_credits";
  provider_message_id: string | null;
  error: string | null;
  error_code: string | null;
  error_reason: string | null;
  retry_count: number;
  last_attempt_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface Database {
  public: {
    Tables: {
      operators: {
        Row: OperatorRow;
        Insert: InsertOf<
          OperatorRow,
          | "id"
          | "owner_name"
          | "phone"
          | "email"
          | "county"
          | "sender_id"
          | "expected_monthly_kes"
          | "expected_termly_kes"
          | "plan_id"
          | "subscription_status"
          | "trial_ends_at"
          | "billing_cycle"
          | "subscription_expires_at"
          | "upgrade_request_plan_id"
          | "upgrade_requested_at"
          | "overdue_reminders_enabled"
          | "payment_receipts_enabled"
          | "created_at"
          | "updated_at"
        >;
        Update: Partial<OperatorRow>;
        Relationships: [];
      };
      payment_methods: {
        Row: PaymentMethodRow;
        Insert: InsertOf<
          PaymentMethodRow,
          | "id"
          | "paybill_number"
          | "paybill_account_rule"
          | "till_number"
          | "store_shortcode"
          | "daraja_consumer_key"
          | "daraja_consumer_secret"
          | "daraja_passkey"
          | "is_active"
          | "is_default"
          | "created_at"
          | "updated_at"
        >;
        Update: Partial<PaymentMethodRow>;
        Relationships: [];
      };
      routes: {
        Row: RouteRow;
        Insert: InsertOf<
          RouteRow,
          | "id"
          | "stops"
          | "van_registration"
          | "driver_name"
          | "driver_phone"
          | "matron_name"
          | "matron_phone"
          | "staff_pin_hash"
          | "created_at"
          | "updated_at"
        >;
        Update: Partial<RouteRow>;
        Relationships: [];
      };
      parents: {
        Row: ParentRow;
        Insert: InsertOf<
          ParentRow,
          "id" | "email" | "notes" | "created_at" | "updated_at"
        >;
        Update: Partial<ParentRow>;
        Relationships: [];
      };
      children: {
        Row: ChildRow;
        Insert: InsertOf<
          ChildRow,
          | "id"
          | "route_id"
          | "grade"
          | "pickup_point"
          | "monthly_fee_kes"
          | "payment_code"
          | "billing_cycle"
          | "next_due_date"
          | "active"
          | "created_at"
          | "updated_at"
        >;
        Update: Partial<ChildRow>;
        Relationships: [];
      };
      payments: {
        Row: PaymentRow;
        Insert: InsertOf<
          PaymentRow,
          | "id"
          | "paid_kes"
          | "status"
          | "channel"
          | "mpesa_receipt"
          | "paid_at"
          | "notes"
          | "created_at"
          | "updated_at"
        >;
        Update: Partial<PaymentRow>;
        Relationships: [];
      };
      sms_logs: {
        Row: SmsLogRow;
        Insert: InsertOf<
          SmsLogRow,
          | "id"
          | "parent_id"
          | "child_id"
          | "payment_id"
          | "status"
          | "provider_message_id"
          | "error"
          | "created_at"
        >;
        Update: Partial<SmsLogRow>;
        Relationships: [];
      };
      reminder_rules: {
        Row: ReminderRuleRow;
        Insert: InsertOf<
          ReminderRuleRow,
          "id" | "enabled" | "template" | "created_at" | "updated_at"
        >;
        Update: Partial<ReminderRuleRow>;
        Relationships: [];
      };
      subscription_plans: {
        Row: SubscriptionPlanRow;
        Insert: InsertOf<
          SubscriptionPlanRow,
          "id" | "billing_interval" | "is_default" | "created_at" | "updated_at"
        >;
        Update: Partial<SubscriptionPlanRow>;
        Relationships: [];
      };
      platform_admins: {
        Row: PlatformAdminRow;
        Insert: InsertOf<PlatformAdminRow, "created_at">;
        Update: Partial<PlatformAdminRow>;
        Relationships: [];
      };
      platform_settings: {
        Row: PlatformSettingsRow;
        Insert: InsertOf<PlatformSettingsRow, "id" | "trial_days" | "updated_at">;
        Update: Partial<PlatformSettingsRow>;
        Relationships: [];
      };
      pickup_events: {
        Row: PickupEventRow;
        Insert: InsertOf<
          PickupEventRow,
          "id" | "picked_up_on" | "picked_up_at"
        >;
        Update: Partial<PickupEventRow>;
        Relationships: [];
      };
      payment_requests: {
        Row: PaymentRequestRow;
        Insert: InsertOf<
          PaymentRequestRow,
          | "id"
          | "parent_id"
          | "child_id"
          | "method_id"
          | "checkout_request_id"
          | "merchant_request_id"
          | "status"
          | "result_code"
          | "result_desc"
          | "mpesa_receipt"
          | "payment_id"
          | "created_at"
          | "updated_at"
        >;
        Update: Partial<PaymentRequestRow>;
        Relationships: [];
      };
      plan_payment_requests: {
        Row: PlanPaymentRequestRow;
        Insert: InsertOf<
          PlanPaymentRequestRow,
          | "id"
          | "checkout_request_id"
          | "merchant_request_id"
          | "billing_cycle"
          | "status"
          | "result_code"
          | "result_desc"
          | "mpesa_receipt"
          | "paid_at"
          | "created_at"
          | "updated_at"
        >;
        Update: Partial<PlanPaymentRequestRow>;
        Relationships: [];
      };
      mpesa_transactions: {
        Row: MpesaTransactionRow;
        Insert: InsertOf<
          MpesaTransactionRow,
          | "id"
          | "operator_id"
          | "parent_id"
          | "child_id"
          | "payment_id"
          | "amount_kes"
          | "phone"
          | "receipt_number"
          | "account_reference"
          | "allocation_status"
          | "note"
          | "created_at"
        >;
        Update: Partial<MpesaTransactionRow>;
        Relationships: [];
      };
    };
    Views: { [_ in never]: never };
    Functions: { [_ in never]: never };
    Enums: { [_ in never]: never };
    CompositeTypes: { [_ in never]: never };
  };
}

export type Tables<T extends keyof Database["public"]["Tables"]> =
  Database["public"]["Tables"][T]["Row"];

export type TablesInsert<T extends keyof Database["public"]["Tables"]> =
  Database["public"]["Tables"][T]["Insert"];

export type TablesUpdate<T extends keyof Database["public"]["Tables"]> =
  Database["public"]["Tables"][T]["Update"];
