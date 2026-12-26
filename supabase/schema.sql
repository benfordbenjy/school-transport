create extension if not exists pgcrypto;

create table if not exists public.operators (
  id uuid primary key default gen_random_uuid(),
  auth_user_id uuid not null unique references auth.users (id) on delete cascade,
  business_name text not null,
  owner_name text not null default '',
  phone text,
  email text not null default '',
  county text,
  sender_id text,
  expected_monthly_kes numeric(12, 2) not null default 0,
  expected_termly_kes numeric(12, 2) not null default 0,
  overdue_reminders_enabled boolean not null default true,
  payment_receipts_enabled boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.operators
  add column if not exists overdue_reminders_enabled boolean not null default true;
alter table public.operators
  add column if not exists payment_receipts_enabled boolean not null default true;
alter table public.operators
  add column if not exists expected_monthly_kes numeric(12, 2) not null default 0;
alter table public.operators
  add column if not exists expected_termly_kes numeric(12, 2) not null default 0;

create table if not exists public.subscription_plans (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  price_kes numeric(12, 2) not null default 0,
  billing_interval text not null default 'monthly'
    check (billing_interval in ('monthly', 'termly', 'yearly')),
  max_children integer not null default 5,
  max_routes integer not null default 1,
  automated_sms_enabled boolean not null default false,
  monthly_sms_limit integer not null default 30,
  monthly_price_kes integer not null default 0,
  termly_price_kes integer not null default 0,
  term_duration_days integer not null default 100,
  is_active boolean not null default true,
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.subscription_plans
  add column if not exists monthly_sms_limit integer not null default 30;
alter table public.subscription_plans
  add column if not exists is_default boolean not null default false;
alter table public.subscription_plans
  add column if not exists monthly_price_kes integer not null default 0;
alter table public.subscription_plans
  add column if not exists termly_price_kes integer not null default 0;
alter table public.subscription_plans
  add column if not exists term_duration_days integer not null default 100;

update public.subscription_plans
  set monthly_price_kes = price_kes::integer
  where monthly_price_kes = 0 and price_kes > 0;

insert into public.subscription_plans
  (name, price_kes, billing_interval, max_children, max_routes, automated_sms_enabled, monthly_sms_limit, is_default)
values
  ('Free Trial', 0, 'monthly', 5, 1, false, 30, true),
  ('Starter Shuttle', 1500, 'monthly', 30, 3, true, 400, false),
  ('Fleet Pro', 4500, 'monthly', 150, 10, true, 2000, false)
on conflict (name) do nothing;

update public.subscription_plans
  set is_default = true
  where name = 'Free Trial'
    and not exists (select 1 from public.subscription_plans where is_default);

create unique index if not exists subscription_plans_one_default_idx
  on public.subscription_plans (is_default)
  where is_default;

create table if not exists public.platform_admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  email text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.platform_settings (
  id integer primary key default 1,
  trial_days integer not null default 30 check (trial_days between 1 and 365),
  updated_at timestamptz not null default now()
);

insert into public.platform_settings (id, trial_days)
values (1, 30)
on conflict (id) do nothing;

alter table public.platform_settings enable row level security;

drop policy if exists platform_settings_select_public on public.platform_settings;
create policy platform_settings_select_public on public.platform_settings
for select to anon, authenticated
using (true);

revoke all on public.platform_settings from anon;
grant select on public.platform_settings to anon, authenticated;

alter table public.operators
  add column if not exists plan_id uuid references public.subscription_plans (id) on delete set null;
alter table public.operators
  add column if not exists subscription_status text not null default 'trial';
alter table public.operators
  add column if not exists trial_ends_at timestamptz;
alter table public.operators
  add column if not exists upgrade_request_plan_id uuid references public.subscription_plans (id) on delete set null;
alter table public.operators
  add column if not exists upgrade_requested_at timestamptz;
alter table public.operators
  add column if not exists billing_cycle text not null default 'trial';
alter table public.operators
  add column if not exists subscription_expires_at timestamptz;

update public.operators
  set subscription_expires_at = trial_ends_at
  where subscription_expires_at is null and trial_ends_at is not null;

update public.operators
  set plan_id = (
    select id from public.subscription_plans
    where is_active
    order by is_default desc, price_kes asc
    limit 1
  )
  where plan_id is null;

update public.operators
  set trial_ends_at = now() + make_interval(days => coalesce((
    select trial_days from public.platform_settings where id = 1
  ), 30))
  where trial_ends_at is null and subscription_status = 'trial';

create or replace function public.assign_default_plan_to_operator()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  default_plan_id uuid;
begin
  if new.plan_id is null then
    select id into default_plan_id
    from public.subscription_plans
    where is_active and is_default
    order by price_kes asc
    limit 1;

    if default_plan_id is null then
      select id into default_plan_id
      from public.subscription_plans
      where is_active
      order by price_kes asc
      limit 1;
    end if;

    new.plan_id := default_plan_id;
  end if;

  if new.subscription_expires_at is null then
    new.billing_cycle := 'trial';
    new.subscription_status := 'trial';
    new.trial_ends_at := now() + make_interval(days => coalesce((
      select trial_days from public.platform_settings where id = 1
    ), 30));
    new.subscription_expires_at := new.trial_ends_at;
  end if;

  return new;
end;
$$;

drop trigger if exists operators_assign_default_plan on public.operators;
create trigger operators_assign_default_plan
before insert on public.operators
for each row execute function public.assign_default_plan_to_operator();

alter table public.subscription_plans enable row level security;
alter table public.platform_admins enable row level security;

drop policy if exists subscription_plans_select_active on public.subscription_plans;
create policy subscription_plans_select_active on public.subscription_plans
for select to anon, authenticated
using (is_active);

drop policy if exists platform_admins_select_self on public.platform_admins;
create policy platform_admins_select_self on public.platform_admins
for select to authenticated
using (user_id = (select auth.uid()));

revoke all on public.subscription_plans, public.platform_admins from anon;
grant select on public.platform_admins to authenticated;
grant select on public.subscription_plans to anon, authenticated;

create table if not exists public.payment_methods (
  id uuid primary key default gen_random_uuid(),
  operator_id uuid not null references public.operators (id) on delete cascade,
  kind text not null check (kind in ('paybill', 'till')),
  paybill_number text,
  paybill_account_rule text check (paybill_account_rule in ('child_code', 'parent_phone')),
  till_number text,
  store_shortcode text,
  daraja_consumer_key text,
  daraja_consumer_secret text,
  daraja_passkey text,
  is_active boolean not null default true,
  is_default boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint payment_methods_shape check (
    (kind = 'paybill' and paybill_number is not null and paybill_account_rule is not null)
    or (kind = 'till' and till_number is not null and store_shortcode is not null)
  )
);

create index if not exists payment_methods_operator_idx
  on public.payment_methods (operator_id);

create unique index if not exists payment_methods_one_default_idx
  on public.payment_methods (operator_id)
  where is_default;

create table if not exists public.routes (
  id uuid primary key default gen_random_uuid(),
  operator_id uuid not null references public.operators (id) on delete cascade,
  name text not null,
  stops text[] not null default '{}',
  van_registration text,
  driver_name text,
  driver_phone text,
  matron_name text,
  matron_phone text,
  staff_pin_hash text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, operator_id)
);

create index if not exists routes_operator_idx on public.routes (operator_id);

create table if not exists public.parents (
  id uuid primary key default gen_random_uuid(),
  operator_id uuid not null references public.operators (id) on delete cascade,
  full_name text not null,
  phone text not null,
  email text,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, operator_id)
);

create index if not exists parents_operator_idx on public.parents (operator_id);

create table if not exists public.children (
  id uuid primary key default gen_random_uuid(),
  operator_id uuid not null references public.operators (id) on delete cascade,
  parent_id uuid not null,
  route_id uuid references public.routes (id) on delete set null,
  full_name text not null,
  school_name text not null,
  grade text,
  pickup_point text,
  monthly_fee_kes numeric(12, 2) not null default 0 check (monthly_fee_kes >= 0),
  payment_code text,
  billing_cycle text not null default 'monthly'
    check (billing_cycle in ('monthly', 'termly')),
  next_due_date date,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, operator_id),
  constraint children_parent_fk foreign key (parent_id, operator_id)
    references public.parents (id, operator_id) on delete cascade
);

create index if not exists children_operator_idx on public.children (operator_id);
create index if not exists children_parent_idx on public.children (parent_id);
create index if not exists children_route_idx on public.children (route_id);

alter table public.routes
  add column if not exists driver_name text,
  add column if not exists driver_phone text,
  add column if not exists matron_name text,
  add column if not exists matron_phone text,
  add column if not exists staff_pin_hash text;

alter table public.children
  add column if not exists payment_code text,
  add column if not exists billing_cycle text not null default 'monthly',
  add column if not exists next_due_date date;

create unique index if not exists children_operator_payment_code_idx
  on public.children (operator_id, payment_code)
  where payment_code is not null;

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  operator_id uuid not null references public.operators (id) on delete cascade,
  parent_id uuid not null,
  child_id uuid not null,
  period text not null,
  amount_kes numeric(12, 2) not null check (amount_kes >= 0),
  paid_kes numeric(12, 2) not null default 0 check (paid_kes >= 0),
  status text not null default 'pending'
    check (status in ('pending', 'partial', 'due_soon', 'paid', 'overdue')),
  channel text not null default 'mpesa'
    check (channel in ('mpesa', 'cash', 'bank_transfer')),
  mpesa_receipt text,
  due_date date not null,
  paid_at timestamptz,
  notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint payments_child_fk foreign key (child_id, operator_id)
    references public.children (id, operator_id) on delete cascade,
  constraint payments_parent_fk foreign key (parent_id, operator_id)
    references public.parents (id, operator_id) on delete cascade
);

create index if not exists payments_operator_idx on public.payments (operator_id);
create index if not exists payments_child_idx on public.payments (child_id);
create index if not exists payments_status_idx on public.payments (operator_id, status);
create index if not exists payments_due_date_idx on public.payments (due_date);

create table if not exists public.sms_logs (
  id uuid primary key default gen_random_uuid(),
  operator_id uuid not null references public.operators (id) on delete cascade,
  parent_id uuid references public.parents (id) on delete set null,
  child_id uuid references public.children (id) on delete set null,
  payment_id uuid references public.payments (id) on delete set null,
  kind text not null check (kind in ('overdue_reminder', 'payment_receipt')),
  to_phone text not null,
  message text not null,
  status text not null default 'queued'
    check (status in ('queued', 'sent', 'delivered', 'failed', 'blocked_no_provider', 'blocked_quota', 'blocked_no_credits')),
  provider_message_id text,
  error text,
  error_code text,
  error_reason text,
  retry_count integer not null default 0,
  last_attempt_at timestamptz,
  updated_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

-- Add new columns to existing databases (non-destructive, idempotent).
alter table public.sms_logs
  add column if not exists error_code text;
alter table public.sms_logs
  add column if not exists error_reason text;
alter table public.sms_logs
  add column if not exists retry_count integer not null default 0;
alter table public.sms_logs
  add column if not exists last_attempt_at timestamptz;
alter table public.sms_logs
  add column if not exists updated_at timestamptz not null default now();

create index if not exists sms_logs_operator_idx
  on public.sms_logs (operator_id, created_at desc);

create table if not exists public.reminder_rules (
  id uuid primary key default gen_random_uuid(),
  operator_id uuid not null references public.operators (id) on delete cascade,
  trigger_type text not null
    check (trigger_type in ('five_days_before', 'on_due_date', 'three_days_overdue', 'seven_days_overdue')),
  enabled boolean not null default true,
  template text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (operator_id, trigger_type)
);

create index if not exists reminder_rules_operator_idx
  on public.reminder_rules (operator_id);

create table if not exists public.pickup_events (
  id uuid primary key default gen_random_uuid(),
  operator_id uuid not null references public.operators (id) on delete cascade,
  route_id uuid references public.routes (id) on delete set null,
  child_id uuid not null references public.children (id) on delete cascade,
  picked_up_on date not null
    default (now() at time zone 'Africa/Nairobi')::date,
  picked_up_at timestamptz not null default now(),
  unique (child_id, picked_up_on)
);

create index if not exists pickup_events_operator_idx
  on public.pickup_events (operator_id, picked_up_on desc);
create index if not exists pickup_events_route_idx
  on public.pickup_events (route_id, picked_up_on);

create table if not exists public.payment_requests (
  id uuid primary key default gen_random_uuid(),
  operator_id uuid not null references public.operators (id) on delete cascade,
  parent_id uuid references public.parents (id) on delete set null,
  child_id uuid references public.children (id) on delete cascade,
  method_id uuid references public.payment_methods (id) on delete set null,
  checkout_request_id text unique,
  merchant_request_id text,
  amount_kes numeric(12, 2) not null check (amount_kes > 0),
  phone text not null,
  status text not null default 'pending'
    check (status in ('pending', 'success', 'failed', 'cancelled', 'timeout')),
  result_code integer,
  result_desc text,
  mpesa_receipt text,
  payment_id uuid references public.payments (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists payment_requests_operator_idx
  on public.payment_requests (operator_id, created_at desc);
create index if not exists payment_requests_child_idx
  on public.payment_requests (child_id);

create table if not exists public.plan_payment_requests (
  id uuid primary key default gen_random_uuid(),
  operator_id uuid not null references public.operators (id) on delete cascade,
  plan_id uuid not null references public.subscription_plans (id) on delete cascade,
  checkout_request_id text unique,
  merchant_request_id text,
  amount_kes numeric(12, 2) not null check (amount_kes > 0),
  phone text not null,
  billing_cycle text not null default 'monthly'
    check (billing_cycle in ('monthly', 'termly')),
  status text not null default 'pending'
    check (status in ('pending', 'success', 'failed', 'cancelled', 'timeout')),
  result_code integer,
  result_desc text,
  mpesa_receipt text,
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists plan_payment_requests_operator_idx
  on public.plan_payment_requests (operator_id, created_at desc);

alter table public.plan_payment_requests
  add column if not exists billing_cycle text not null default 'monthly';

create table if not exists public.mpesa_transactions (
  id uuid primary key default gen_random_uuid(),
  operator_id uuid references public.operators (id) on delete set null,
  parent_id uuid references public.parents (id) on delete set null,
  child_id uuid references public.children (id) on delete set null,
  payment_id uuid references public.payments (id) on delete set null,
  source text not null check (source in ('c2b_confirmation', 'c2b_validation')),
  amount_kes numeric(12, 2),
  phone text,
  receipt_number text,
  account_reference text,
  allocation_status text not null default 'received'
    check (allocation_status in ('received', 'allocated', 'unallocated', 'failed')),
  note text,
  raw_payload jsonb not null,
  created_at timestamptz not null default now()
);

create index if not exists mpesa_transactions_operator_idx
  on public.mpesa_transactions (operator_id, created_at desc);

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists operators_set_updated_at on public.operators;
create trigger operators_set_updated_at
before update on public.operators
for each row execute function public.set_updated_at();

drop trigger if exists payment_methods_set_updated_at on public.payment_methods;
create trigger payment_methods_set_updated_at
before update on public.payment_methods
for each row execute function public.set_updated_at();

drop trigger if exists routes_set_updated_at on public.routes;
create trigger routes_set_updated_at
before update on public.routes
for each row execute function public.set_updated_at();

drop trigger if exists parents_set_updated_at on public.parents;
create trigger parents_set_updated_at
before update on public.parents
for each row execute function public.set_updated_at();

drop trigger if exists children_set_updated_at on public.children;
create trigger children_set_updated_at
before update on public.children
for each row execute function public.set_updated_at();

drop trigger if exists payments_set_updated_at on public.payments;
create trigger payments_set_updated_at
before update on public.payments
for each row execute function public.set_updated_at();

drop trigger if exists reminder_rules_set_updated_at on public.reminder_rules;
create trigger reminder_rules_set_updated_at
before update on public.reminder_rules
for each row execute function public.set_updated_at();

drop trigger if exists subscription_plans_set_updated_at on public.subscription_plans;
create trigger subscription_plans_set_updated_at
before update on public.subscription_plans
for each row execute function public.set_updated_at();

drop trigger if exists platform_settings_set_updated_at on public.platform_settings;
create trigger platform_settings_set_updated_at
before update on public.platform_settings
for each row execute function public.set_updated_at();

drop trigger if exists payment_requests_set_updated_at on public.payment_requests;
create trigger payment_requests_set_updated_at
before update on public.payment_requests
for each row execute function public.set_updated_at();

drop trigger if exists plan_payment_requests_set_updated_at on public.plan_payment_requests;
create trigger plan_payment_requests_set_updated_at
before update on public.plan_payment_requests
for each row execute function public.set_updated_at();

create or replace function public.handle_new_operator()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.raw_user_meta_data ->> 'business_name' is not null then
    insert into public.operators (
      auth_user_id, business_name, owner_name, phone, email
    )
    values (
      new.id,
      coalesce(new.raw_user_meta_data ->> 'business_name', 'My Shuttle'),
      coalesce(new.raw_user_meta_data ->> 'owner_name', ''),
      new.raw_user_meta_data ->> 'phone',
      coalesce(new.email, '')
    )
    on conflict (auth_user_id) do nothing;
  end if;

  return new;
end;
$$;

create or replace function public.protect_subscription_fields()
returns trigger
language plpgsql
as $$
begin
  if (
    new.plan_id is distinct from old.plan_id or
    new.subscription_status is distinct from old.subscription_status or
    new.trial_ends_at is distinct from old.trial_ends_at
  ) and current_user not in ('service_role', 'postgres', 'supabase_admin') then
    raise exception 'Subscription details can only be changed by the platform admin.';
  end if;
  return new;
end;
$$;

drop trigger if exists operators_protect_subscription on public.operators;
create trigger operators_protect_subscription
before update on public.operators
for each row execute function public.protect_subscription_fields();

revoke all on function public.handle_new_operator() from public;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_operator();

alter table public.operators enable row level security;
alter table public.payment_methods enable row level security;
alter table public.routes enable row level security;
alter table public.parents enable row level security;
alter table public.children enable row level security;
alter table public.payments enable row level security;
alter table public.sms_logs enable row level security;
alter table public.reminder_rules enable row level security;
alter table public.pickup_events enable row level security;
alter table public.payment_requests enable row level security;
alter table public.plan_payment_requests enable row level security;
alter table public.mpesa_transactions enable row level security;

drop policy if exists operators_select_own on public.operators;
create policy operators_select_own on public.operators
for select to authenticated
using (auth_user_id = (select auth.uid()));

drop policy if exists operators_insert_own on public.operators;
create policy operators_insert_own on public.operators
for insert to authenticated
with check (auth_user_id = (select auth.uid()));

drop policy if exists operators_update_own on public.operators;
create policy operators_update_own on public.operators
for update to authenticated
using (auth_user_id = (select auth.uid()))
with check (auth_user_id = (select auth.uid()));

drop policy if exists payment_methods_select_own on public.payment_methods;
create policy payment_methods_select_own on public.payment_methods
for select to authenticated
using (operator_id = (select id from public.operators where auth_user_id = (select auth.uid())));

drop policy if exists payment_methods_insert_own on public.payment_methods;
create policy payment_methods_insert_own on public.payment_methods
for insert to authenticated
with check (operator_id = (select id from public.operators where auth_user_id = (select auth.uid())));

drop policy if exists payment_methods_update_own on public.payment_methods;
create policy payment_methods_update_own on public.payment_methods
for update to authenticated
using (operator_id = (select id from public.operators where auth_user_id = (select auth.uid())))
with check (operator_id = (select id from public.operators where auth_user_id = (select auth.uid())));

drop policy if exists payment_methods_delete_own on public.payment_methods;
create policy payment_methods_delete_own on public.payment_methods
for delete to authenticated
using (operator_id = (select id from public.operators where auth_user_id = (select auth.uid())));

drop policy if exists routes_select_own on public.routes;
create policy routes_select_own on public.routes
for select to authenticated
using (operator_id = (select id from public.operators where auth_user_id = (select auth.uid())));

drop policy if exists routes_insert_own on public.routes;
create policy routes_insert_own on public.routes
for insert to authenticated
with check (operator_id = (select id from public.operators where auth_user_id = (select auth.uid())));

drop policy if exists routes_update_own on public.routes;
create policy routes_update_own on public.routes
for update to authenticated
using (operator_id = (select id from public.operators where auth_user_id = (select auth.uid())))
with check (operator_id = (select id from public.operators where auth_user_id = (select auth.uid())));

drop policy if exists routes_delete_own on public.routes;
create policy routes_delete_own on public.routes
for delete to authenticated
using (operator_id = (select id from public.operators where auth_user_id = (select auth.uid())));

drop policy if exists parents_select_own on public.parents;
create policy parents_select_own on public.parents
for select to authenticated
using (operator_id = (select id from public.operators where auth_user_id = (select auth.uid())));

drop policy if exists parents_insert_own on public.parents;
create policy parents_insert_own on public.parents
for insert to authenticated
with check (operator_id = (select id from public.operators where auth_user_id = (select auth.uid())));

drop policy if exists parents_update_own on public.parents;
create policy parents_update_own on public.parents
for update to authenticated
using (operator_id = (select id from public.operators where auth_user_id = (select auth.uid())))
with check (operator_id = (select id from public.operators where auth_user_id = (select auth.uid())));

drop policy if exists parents_delete_own on public.parents;
create policy parents_delete_own on public.parents
for delete to authenticated
using (operator_id = (select id from public.operators where auth_user_id = (select auth.uid())));

drop policy if exists children_select_own on public.children;
create policy children_select_own on public.children
for select to authenticated
using (operator_id = (select id from public.operators where auth_user_id = (select auth.uid())));

drop policy if exists children_insert_own on public.children;
create policy children_insert_own on public.children
for insert to authenticated
with check (operator_id = (select id from public.operators where auth_user_id = (select auth.uid())));

drop policy if exists children_update_own on public.children;
create policy children_update_own on public.children
for update to authenticated
using (operator_id = (select id from public.operators where auth_user_id = (select auth.uid())))
with check (operator_id = (select id from public.operators where auth_user_id = (select auth.uid())));

drop policy if exists children_delete_own on public.children;
create policy children_delete_own on public.children
for delete to authenticated
using (operator_id = (select id from public.operators where auth_user_id = (select auth.uid())));

drop policy if exists payments_select_own on public.payments;
create policy payments_select_own on public.payments
for select to authenticated
using (operator_id = (select id from public.operators where auth_user_id = (select auth.uid())));

drop policy if exists payments_insert_own on public.payments;
create policy payments_insert_own on public.payments
for insert to authenticated
with check (operator_id = (select id from public.operators where auth_user_id = (select auth.uid())));

drop policy if exists payments_update_own on public.payments;
create policy payments_update_own on public.payments
for update to authenticated
using (operator_id = (select id from public.operators where auth_user_id = (select auth.uid())))
with check (operator_id = (select id from public.operators where auth_user_id = (select auth.uid())));

drop policy if exists payments_delete_own on public.payments;
create policy payments_delete_own on public.payments
for delete to authenticated
using (operator_id = (select id from public.operators where auth_user_id = (select auth.uid())));

drop policy if exists sms_logs_select_own on public.sms_logs;
create policy sms_logs_select_own on public.sms_logs
for select to authenticated
using (operator_id = (select id from public.operators where auth_user_id = (select auth.uid())));

drop policy if exists sms_logs_insert_own on public.sms_logs;
create policy sms_logs_insert_own on public.sms_logs
for insert to authenticated
with check (operator_id = (select id from public.operators where auth_user_id = (select auth.uid())));

drop policy if exists sms_logs_update_own on public.sms_logs;
create policy sms_logs_update_own on public.sms_logs
for update to authenticated
using (operator_id = (select id from public.operators where auth_user_id = (select auth.uid())))
with check (operator_id = (select id from public.operators where auth_user_id = (select auth.uid())));

drop policy if exists sms_logs_delete_own on public.sms_logs;
create policy sms_logs_delete_own on public.sms_logs
for delete to authenticated
using (operator_id = (select id from public.operators where auth_user_id = (select auth.uid())));

drop policy if exists reminder_rules_select_own on public.reminder_rules;
create policy reminder_rules_select_own on public.reminder_rules
for select to authenticated
using (operator_id = (select id from public.operators where auth_user_id = (select auth.uid())));

drop policy if exists reminder_rules_insert_own on public.reminder_rules;
create policy reminder_rules_insert_own on public.reminder_rules
for insert to authenticated
with check (operator_id = (select id from public.operators where auth_user_id = (select auth.uid())));

drop policy if exists reminder_rules_update_own on public.reminder_rules;
create policy reminder_rules_update_own on public.reminder_rules
for update to authenticated
using (operator_id = (select id from public.operators where auth_user_id = (select auth.uid())))
with check (operator_id = (select id from public.operators where auth_user_id = (select auth.uid())));

drop policy if exists reminder_rules_delete_own on public.reminder_rules;
create policy reminder_rules_delete_own on public.reminder_rules
for delete to authenticated
using (operator_id = (select id from public.operators where auth_user_id = (select auth.uid())));

drop policy if exists pickup_events_select_own on public.pickup_events;
create policy pickup_events_select_own on public.pickup_events
for select to authenticated
using (operator_id = (select id from public.operators where auth_user_id = (select auth.uid())));

drop policy if exists pickup_events_insert_own on public.pickup_events;
create policy pickup_events_insert_own on public.pickup_events
for insert to authenticated
with check (operator_id = (select id from public.operators where auth_user_id = (select auth.uid())));

drop policy if exists pickup_events_update_own on public.pickup_events;
create policy pickup_events_update_own on public.pickup_events
for update to authenticated
using (operator_id = (select id from public.operators where auth_user_id = (select auth.uid())))
with check (operator_id = (select id from public.operators where auth_user_id = (select auth.uid())));

drop policy if exists pickup_events_delete_own on public.pickup_events;
create policy pickup_events_delete_own on public.pickup_events
for delete to authenticated
using (operator_id = (select id from public.operators where auth_user_id = (select auth.uid())));

drop policy if exists payment_requests_select_own on public.payment_requests;
create policy payment_requests_select_own on public.payment_requests
for select to authenticated
using (operator_id = (select id from public.operators where auth_user_id = (select auth.uid())));

drop policy if exists payment_requests_insert_own on public.payment_requests;
create policy payment_requests_insert_own on public.payment_requests
for insert to authenticated
with check (operator_id = (select id from public.operators where auth_user_id = (select auth.uid())));

drop policy if exists payment_requests_update_own on public.payment_requests;
create policy payment_requests_update_own on public.payment_requests
for update to authenticated
using (operator_id = (select id from public.operators where auth_user_id = (select auth.uid())))
with check (operator_id = (select id from public.operators where auth_user_id = (select auth.uid())));

drop policy if exists payment_requests_delete_own on public.payment_requests;
create policy payment_requests_delete_own on public.payment_requests
for delete to authenticated
using (operator_id = (select id from public.operators where auth_user_id = (select auth.uid())));

drop policy if exists plan_payment_requests_select_own on public.plan_payment_requests;
create policy plan_payment_requests_select_own on public.plan_payment_requests
for select to authenticated
using (operator_id = (select id from public.operators where auth_user_id = (select auth.uid())));

drop policy if exists plan_payment_requests_insert_own on public.plan_payment_requests;
create policy plan_payment_requests_insert_own on public.plan_payment_requests
for insert to authenticated
with check (operator_id = (select id from public.operators where auth_user_id = (select auth.uid())));

drop policy if exists plan_payment_requests_update_own on public.plan_payment_requests;
create policy plan_payment_requests_update_own on public.plan_payment_requests
for update to authenticated
using (operator_id = (select id from public.operators where auth_user_id = (select auth.uid())))
with check (operator_id = (select id from public.operators where auth_user_id = (select auth.uid())));

drop policy if exists mpesa_transactions_select_own on public.mpesa_transactions;
create policy mpesa_transactions_select_own on public.mpesa_transactions
for select to authenticated
using (operator_id = (select id from public.operators where auth_user_id = (select auth.uid())));

drop policy if exists mpesa_transactions_delete_own on public.mpesa_transactions;
create policy mpesa_transactions_delete_own on public.mpesa_transactions
for delete to authenticated
using (operator_id = (select id from public.operators where auth_user_id = (select auth.uid())));

grant usage on schema public to authenticated;

revoke all on
  public.operators,
  public.payment_methods,
  public.routes,
  public.parents,
  public.children,
  public.payments,
  public.sms_logs,
  public.reminder_rules,
  public.pickup_events,
  public.payment_requests,
  public.plan_payment_requests,
  public.mpesa_transactions
from anon;

grant select, insert, update, delete on
  public.operators,
  public.payment_methods,
  public.routes,
  public.parents,
  public.children,
  public.payments,
  public.sms_logs,
  public.reminder_rules,
  public.pickup_events,
  public.payment_requests
to authenticated;

grant select, delete on public.mpesa_transactions to authenticated;
grant select, insert on public.plan_payment_requests to authenticated;

do $$
declare
  target_table text;
begin
  if not exists (select 1 from pg_publication where pubname = 'supabase_realtime') then
    return;
  end if;
  foreach target_table in array array['payments', 'sms_logs', 'payment_requests'] loop
    if not exists (
      select 1
      from pg_publication_tables
      where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = target_table
    ) then
      execute format(
        'alter publication supabase_realtime add table public.%I',
        target_table
      );
    end if;
  end loop;
end
$$;