-- REVIEW ONLY: refund reconciliation design, not an executable refund endpoint.
-- Stripe-confirmed successful refunds only. Never issue a refund from this ledger.
begin;
create table txv_payments_private.sandbox_refund_receipts (
 stripe_refund_id text primary key check (stripe_refund_id ~ '^re_[A-Za-z0-9]+$'),
 order_id uuid not null references txv_payments_private.sandbox_payment_receipts(order_id) on delete restrict,
 stripe_event_id text not null unique check (stripe_event_id ~ '^evt_[A-Za-z0-9]+$'),
 refund_sen bigint not null check (refund_sen between 1 and 99999999),
 application_fee_refunded_sen bigint not null check (application_fee_refunded_sen between 0 and 99999999),
 currency text not null check (currency='myr'),
 livemode boolean not null check (livemode=false),
 recorded_at timestamptz not null default now()
);
alter table txv_payments_private.sandbox_refund_receipts enable row level security;
revoke all on txv_payments_private.sandbox_refund_receipts from public,anon,authenticated;
grant select on txv_payments_private.sandbox_refund_receipts to service_role;
-- Deliberately no insert grant until trusted transaction is implemented.
-- Future transaction must lock original receipt, verify account and payment intent,
-- reconcile actual Stripe application fee refunds, cap cumulative refunds at original
-- payment and fee, and deduplicate both refund and event IDs.
-- Agent reversal policy for partial refunds requires approval; no payout or wallet credit.
commit;
