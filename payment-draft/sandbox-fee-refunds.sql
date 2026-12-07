-- REVIEW ONLY. Separate application-fee refund receipts from customer refunds.
begin;
create table txv_payments_private.sandbox_fee_refunds (
 fee_refund_id text primary key check(fee_refund_id ~ '^fr_[A-Za-z0-9]+$'),
 order_id uuid not null references txv_payments_private.sandbox_payment_receipts(order_id) on delete restrict,
 application_fee_id text not null check(application_fee_id ~ '^fee_[A-Za-z0-9]+$'),
 amount_sen bigint not null check(amount_sen between 1 and 99999999),
 recorded_at timestamptz not null default now()
);
alter table txv_payments_private.sandbox_fee_refunds enable row level security;
revoke all on txv_payments_private.sandbox_fee_refunds from public,anon,authenticated,service_role;
grant select on txv_payments_private.sandbox_fee_refunds to service_role;
-- No write until Stripe application fee is independently bound to the original charge.
-- Future writer must lock original receipt and cap combined fee refunds at original fee.
-- Agent balances remain frozen pending approved reversal policy.
commit;
