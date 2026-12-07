-- REVIEW ONLY. Do not apply to production automatically.
begin;
create schema if not exists txv_payments_private;
revoke all on schema txv_payments_private from public, anon, authenticated;
grant usage on schema txv_payments_private to service_role;
create table txv_payments_private.stripe_seller_accounts (
 seller_profile_id uuid not null references public.seller_profiles(id) on delete restrict,
 stripe_account_id text not null check (stripe_account_id ~ '^acct_[A-Za-z0-9]+$'),
 livemode boolean not null default false check (livemode = false),
 country text not null check (country = 'MY'),
 created_at timestamptz not null default now(),
 primary key (seller_profile_id, livemode),
 unique (stripe_account_id, livemode)
);
alter table txv_payments_private.stripe_seller_accounts enable row level security;
revoke all on txv_payments_private.stripe_seller_accounts from public, anon, authenticated;
grant select, insert on txv_payments_private.stripe_seller_accounts to service_role;
-- No public API exposure; trusted backend database connection required.
commit;
