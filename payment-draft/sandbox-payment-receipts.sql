-- REVIEW ONLY: sandbox payment receipts. Do not apply automatically.
begin;
create schema if not exists txv_payments_private;
revoke all on schema txv_payments_private from public, anon, authenticated;
create table txv_payments_private.sandbox_payment_receipts (
 order_id uuid primary key references public.orders(id) on delete restrict,
 stripe_account_id text not null check (stripe_account_id ~ '^acct_[A-Za-z0-9]+$'),
 stripe_session_id text not null unique check (stripe_session_id ~ '^cs_test_[A-Za-z0-9]+$'),
 stripe_payment_intent_id text not null unique check (stripe_payment_intent_id ~ '^pi_[A-Za-z0-9]+$'),
 stripe_event_id text not null unique check (stripe_event_id ~ '^evt_[A-Za-z0-9]+$'),
 currency text not null check (currency = 'myr'),
 livemode boolean not null check (livemode = false),
 item_sen bigint not null check (item_sen > 0),
 shipping_sen bigint not null check (shipping_sen >= 0),
 total_sen bigint not null check (total_sen = item_sen + shipping_sen and total_sen <= 99999999),
 platform_fee_sen bigint not null check (platform_fee_sen = (item_sen * 5 + 50) / 100 and platform_fee_sen > 0 and platform_fee_sen < total_sen),
 agent_eligible boolean not null,
 agent_fee_sen bigint not null check (agent_fee_sen = case when agent_eligible then (platform_fee_sen * 25 + 50) / 100 else 0 end),
 platform_net_sen bigint generated always as (platform_fee_sen - agent_fee_sen) stored,
 recorded_at timestamptz not null default now()
);
alter table txv_payments_private.sandbox_payment_receipts enable row level security;
revoke all on txv_payments_private.sandbox_payment_receipts from public, anon, authenticated;
grant usage on schema txv_payments_private to service_role;
grant select, insert on txv_payments_private.sandbox_payment_receipts to service_role;
-- Receipt insert and order transition must be atomic in a future trusted transaction.
-- Never credit wallets or treat this receipt as payout authorization.
commit;
