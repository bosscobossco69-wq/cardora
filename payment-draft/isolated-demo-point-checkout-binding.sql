-- Disabled discounted checkout binding draft. No payment or points mutation.
begin;
create table txv_sandbox_business.point_checkout_bindings(
 order_id uuid primary key references txv_sandbox_business.point_redemptions(order_id),
 stripe_account_id text not null check(stripe_account_id ~ '^acct_[A-Za-z0-9]+$'),
 stripe_session_id text not null unique check(stripe_session_id ~ '^cs_test_[A-Za-z0-9]+$'),
 merchandise_sen bigint not null check(merchandise_sen between 1 and 99999999),
 shipping_sen bigint not null check(shipping_sen between 0 and 99999999),
 discount_sen bigint not null check(discount_sen>0 and discount_sen<merchandise_sen),
 original_fee_sen bigint generated always as ((merchandise_sen*5+50)/100) stored,
 charge_sen bigint generated always as (merchandise_sen+shipping_sen-discount_sen) stored,
 adjusted_fee_sen bigint generated always as ((merchandise_sen*5+50)/100-discount_sen) stored,
 check(merchandise_sen+shipping_sen<=99999999),
 check(discount_sen<=(merchandise_sen*5+50)/100)
);
alter table txv_sandbox_business.point_checkout_bindings enable row level security;
revoke all on txv_sandbox_business.point_checkout_bindings from public,anon,authenticated,service_role;
-- Future trusted writer must validate reservation ownership, exact order subtotal,
-- approved funding policy and reward liabilities. No runtime grants.
commit;
