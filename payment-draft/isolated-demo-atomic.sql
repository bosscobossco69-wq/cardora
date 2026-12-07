-- Sandbox only. Never apply to production.
BEGIN;
-- Draft: dedicated sandbox schema, no changes to existing public business tables.
-- Existing payment RPCs must be adapted to this schema before deployment.

create schema txv_sandbox_business;
revoke all on schema txv_sandbox_business from public,anon,authenticated;
grant usage on schema txv_sandbox_business to service_role;
create table txv_sandbox_business.users(id uuid primary key default gen_random_uuid(),auth_user_id uuid not null unique,status text not null check(status in ('active','disabled')),role text not null check(role='user'));
create table txv_sandbox_business.seller_profiles(id uuid primary key default gen_random_uuid(),user_id uuid not null unique references txv_sandbox_business.users(id),status text not null,verification_status text not null);
create table txv_sandbox_business.listings(id uuid primary key default gen_random_uuid(),status text not null,currency text not null check(currency='MYR'),inventory integer not null check(inventory>=0),price numeric(12,2) not null check(price>0));
create table txv_sandbox_business.listing_details(listing_id uuid primary key references txv_sandbox_business.listings(id),seller_id uuid not null references txv_sandbox_business.seller_profiles(id),shipping_fee numeric(12,2) not null check(shipping_fee>=0));
create table txv_sandbox_business.orders(id uuid primary key default gen_random_uuid(),user_id uuid not null references txv_sandbox_business.users(id),status text not null,total numeric(12,2) not null check(total>0),currency text not null check(currency='MYR'));
create table txv_sandbox_business.order_items(id uuid primary key default gen_random_uuid(),order_id uuid not null references txv_sandbox_business.orders(id),listing_id uuid not null references txv_sandbox_business.listings(id),quantity integer not null check(quantity>0),unit_price numeric(12,2) not null check(unit_price>0));
alter table txv_sandbox_business.users enable row level security;
alter table txv_sandbox_business.seller_profiles enable row level security;
alter table txv_sandbox_business.listings enable row level security;
alter table txv_sandbox_business.listing_details enable row level security;
alter table txv_sandbox_business.orders enable row level security;
alter table txv_sandbox_business.order_items enable row level security;
revoke all on all tables in schema txv_sandbox_business from public,anon,authenticated;
grant select,update on txv_sandbox_business.users,txv_sandbox_business.orders,txv_sandbox_business.listings,txv_sandbox_business.listing_details,txv_sandbox_business.seller_profiles to service_role;
grant select on txv_sandbox_business.order_items to service_role;


-- Generated isolated sandbox draft. Requires isolated-demo-bootstrap.sql first.
-- Never execute on production. Review RPC name collisions before installation.
-- Source: stripe-account-schema.sql
-- REVIEW ONLY. Do not apply to production automatically.

create schema if not exists txv_isolated_payments_private;
revoke all on schema txv_isolated_payments_private from public, anon, authenticated;
grant usage on schema txv_isolated_payments_private to service_role;
create table txv_isolated_payments_private.stripe_seller_accounts (
 seller_profile_id uuid not null references txv_sandbox_business.seller_profiles(id) on delete restrict,
 stripe_account_id text not null check (stripe_account_id ~ '^acct_[A-Za-z0-9]+$'),
 livemode boolean not null default false check (livemode = false),
 country text not null check (country = 'MY'),
 created_at timestamptz not null default now(),
 primary key (seller_profile_id, livemode),
 unique (stripe_account_id, livemode)
);
alter table txv_isolated_payments_private.stripe_seller_accounts enable row level security;
revoke all on txv_isolated_payments_private.stripe_seller_accounts from public, anon, authenticated;
grant select, insert on txv_isolated_payments_private.stripe_seller_accounts to service_role;
-- No public API exposure; trusted backend database connection required.



-- Source: sandbox-payment-receipts.sql
-- REVIEW ONLY: sandbox payment receipts. Do not apply automatically.

create schema if not exists txv_isolated_payments_private;
revoke all on schema txv_isolated_payments_private from public, anon, authenticated;
create table txv_isolated_payments_private.sandbox_payment_receipts (
 order_id uuid primary key references txv_sandbox_business.orders(id) on delete restrict,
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
alter table txv_isolated_payments_private.sandbox_payment_receipts enable row level security;
revoke all on txv_isolated_payments_private.sandbox_payment_receipts from public, anon, authenticated;
grant usage on schema txv_isolated_payments_private to service_role;
grant select, insert on txv_isolated_payments_private.sandbox_payment_receipts to service_role;
-- Receipt insert and order transition must be atomic in a future trusted transaction.
-- Never credit wallets or treat this receipt as payout authorization.



-- Source: sandbox-payment-transaction.sql
-- REVIEW ONLY. Isolated sandbox order binding; no public order status changes.

create table txv_isolated_payments_private.sandbox_checkout_bindings (
 order_id uuid primary key references txv_sandbox_business.orders(id) on delete restrict,
 stripe_account_id text not null check (stripe_account_id ~ '^acct_[A-Za-z0-9]+$'),
 stripe_session_id text not null unique check (stripe_session_id ~ '^cs_test_[A-Za-z0-9]+$'),
 item_sen bigint not null check (item_sen between 1 and 99999999),
 shipping_sen bigint not null check (shipping_sen between 0 and 99999999),
 agent_eligible boolean not null,
 status text not null default 'pending' check (status in ('pending','paid','cancelled')),
 check (item_sen + shipping_sen <= 99999999)
);
alter table txv_isolated_payments_private.sandbox_checkout_bindings enable row level security;
revoke all on txv_isolated_payments_private.sandbox_checkout_bindings from public, anon, authenticated;
grant select,insert,update on txv_isolated_payments_private.sandbox_checkout_bindings to service_role;
create function txv_isolated_payments_private.record_sandbox_payment(
 p_order uuid,p_account text,p_session text,p_intent text,p_event text,p_amount bigint
) returns text language plpgsql security invoker set search_path = '' as $$
declare b txv_isolated_payments_private.sandbox_checkout_bindings%rowtype;
 f bigint;
begin
 -- Caller must verify raw signature and paid Stripe session before invocation.
 select * into strict b from txv_isolated_payments_private.sandbox_checkout_bindings where order_id=p_order for update;
 if p_account is distinct from b.stripe_account_id or p_session is distinct from b.stripe_session_id
 or p_amount is distinct from b.item_sen+b.shipping_sen then raise exception 'CHECKOUT_MISMATCH'; end if;
 if b.status='paid' then
 if exists(select 1 from txv_isolated_payments_private.sandbox_payment_receipts r where r.order_id=p_order and r.stripe_payment_intent_id=p_intent and r.stripe_session_id=p_session and r.stripe_account_id=p_account) then return 'already_paid'; end if;
 raise exception 'PAYMENT_CONFLICT';
 end if;
 if b.status<>'pending' then raise exception 'ORDER_NOT_PENDING'; end if;
 f := (b.item_sen*5+50)/100;
 insert into txv_isolated_payments_private.sandbox_payment_receipts(order_id,stripe_account_id,stripe_session_id,stripe_payment_intent_id,stripe_event_id,currency,livemode,item_sen,shipping_sen,total_sen,platform_fee_sen,agent_eligible,agent_fee_sen)
 values(p_order,p_account,p_session,p_intent,p_event,'myr',false,b.item_sen,b.shipping_sen,p_amount,f,b.agent_eligible,case when b.agent_eligible then (f*25+50)/100 else 0 end);
 update txv_isolated_payments_private.sandbox_checkout_bindings set status='paid' where order_id=p_order;
 return 'recorded';
end; $$;
revoke all on function txv_isolated_payments_private.record_sandbox_payment(uuid,text,text,text,text,bigint) from public,anon,authenticated;
grant execute on function txv_isolated_payments_private.record_sandbox_payment(uuid,text,text,text,text,bigint) to service_role;



-- Source: sandbox-payment-rpc.sql
-- REVIEW ONLY. Apply after sandbox-payment-transaction.sql in an isolated test database.

create function public.txv_isolated_sandbox_checkout_lookup(p_session text,p_account text)
returns table("orderId" uuid,"accountId" text,"sessionId" text,"amountSen" bigint)
language sql stable security invoker set search_path='' as $$
 select b.order_id,b.stripe_account_id,b.stripe_session_id,b.item_sen+b.shipping_sen
 from txv_isolated_payments_private.sandbox_checkout_bindings b
 where b.stripe_session_id=p_session and b.stripe_account_id=p_account
 and b.status in ('pending','paid');
$$;
revoke all on function public.txv_isolated_sandbox_checkout_lookup(text,text) from public,anon,authenticated;
grant execute on function public.txv_isolated_sandbox_checkout_lookup(text,text) to service_role;
create function public.txv_isolated_sandbox_payment_record(p_order uuid,p_account text,p_session text,p_intent text,p_event text,p_amount bigint)
returns text language sql security invoker set search_path='' as $$
 select txv_isolated_payments_private.record_sandbox_payment(p_order,p_account,p_session,p_intent,p_event,p_amount);
$$;
revoke all on function public.txv_isolated_sandbox_payment_record(uuid,text,text,text,text,bigint) from public,anon,authenticated;
grant execute on function public.txv_isolated_sandbox_payment_record(uuid,text,text,text,text,bigint) to service_role;
-- Verify actual grants, schema exposure and RLS in isolated test DB before use.
-- Only verified server webhook may invoke the recording wrapper.



-- Source: sandbox-refund-receipts.sql
-- REVIEW ONLY: refund reconciliation design, not an executable refund endpoint.
-- Stripe-confirmed successful refunds only. Never issue a refund from this ledger.

create table txv_isolated_payments_private.sandbox_refund_receipts (
 stripe_refund_id text primary key check (stripe_refund_id ~ '^re_[A-Za-z0-9]+$'),
 order_id uuid not null references txv_isolated_payments_private.sandbox_payment_receipts(order_id) on delete restrict,
 stripe_event_id text not null unique check (stripe_event_id ~ '^evt_[A-Za-z0-9]+$'),
 refund_sen bigint not null check (refund_sen between 1 and 99999999),
 application_fee_refunded_sen bigint not null check (application_fee_refunded_sen between 0 and 99999999),
 currency text not null check (currency='myr'),
 livemode boolean not null check (livemode=false),
 recorded_at timestamptz not null default now()
);
alter table txv_isolated_payments_private.sandbox_refund_receipts enable row level security;
revoke all on txv_isolated_payments_private.sandbox_refund_receipts from public,anon,authenticated;
grant select on txv_isolated_payments_private.sandbox_refund_receipts to service_role;
-- Deliberately no insert grant until trusted transaction is implemented.
-- Future transaction must lock original receipt, verify account and payment intent,
-- reconcile actual Stripe application fee refunds, cap cumulative refunds at original
-- payment and fee, and deduplicate both refund and event IDs.
-- Agent reversal policy for partial refunds requires approval; no payout or wallet credit.



-- Source: sandbox-refund-transaction.sql
-- REVIEW ONLY. Record verified refund snapshots, not refund requests.
-- Fee refunds are reconciled separately because Stripe may report them independently.

create function txv_isolated_payments_private.record_sandbox_refund(
 p_order uuid,p_account text,p_intent text,p_refund text,p_event text,p_amount bigint,p_fee_refund bigint
) returns text language plpgsql security invoker set search_path='' as $$
declare r txv_isolated_payments_private.sandbox_payment_receipts%rowtype;
 old txv_isolated_payments_private.sandbox_refund_receipts%rowtype;
 total_refunded numeric; fee_refunded numeric;
begin
 select * into strict r from txv_isolated_payments_private.sandbox_payment_receipts where order_id=p_order for update;
 if p_account is distinct from r.stripe_account_id or p_intent is distinct from r.stripe_payment_intent_id then raise exception 'REFUND_CONTEXT_MISMATCH'; end if;
 if p_amount is null or p_amount<=0 or p_fee_refund is distinct from 0::bigint then raise exception 'INVALID_OR_UNRECONCILED_REFUND'; end if;
 select * into old from txv_isolated_payments_private.sandbox_refund_receipts where stripe_refund_id=p_refund;
 if found then
 if old.order_id=p_order and old.refund_sen=p_amount and old.application_fee_refunded_sen=0 then return 'already_recorded'; end if;
 raise exception 'REFUND_CONFLICT';
 end if;
 select coalesce(sum(refund_sen),0),coalesce(sum(application_fee_refunded_sen),0) into total_refunded,fee_refunded from txv_isolated_payments_private.sandbox_refund_receipts where order_id=p_order;
 if total_refunded+p_amount>r.total_sen or fee_refunded>r.platform_fee_sen then raise exception 'REFUND_LIMIT_EXCEEDED'; end if;
 insert into txv_isolated_payments_private.sandbox_refund_receipts(stripe_refund_id,order_id,stripe_event_id,refund_sen,application_fee_refunded_sen,currency,livemode)
 values(p_refund,p_order,p_event,p_amount,0,'myr',false);
 return 'recorded';
end; $$;
revoke all on function txv_isolated_payments_private.record_sandbox_refund(uuid,text,text,text,text,bigint,bigint) from public,anon,authenticated,service_role;
-- Intentionally disabled: fee refund reconciliation and verified Stripe refund adapter
-- must be completed before granting execution or insert permissions.



-- Source: sandbox-fee-refunds.sql
-- REVIEW ONLY. Separate application-fee refund receipts from customer refunds.

create table txv_isolated_payments_private.sandbox_fee_refunds (
 fee_refund_id text primary key check(fee_refund_id ~ '^fr_[A-Za-z0-9]+$'),
 order_id uuid not null references txv_isolated_payments_private.sandbox_payment_receipts(order_id) on delete restrict,
 application_fee_id text not null check(application_fee_id ~ '^fee_[A-Za-z0-9]+$'),
 amount_sen bigint not null check(amount_sen between 1 and 99999999),
 recorded_at timestamptz not null default now()
);
alter table txv_isolated_payments_private.sandbox_fee_refunds enable row level security;
revoke all on txv_isolated_payments_private.sandbox_fee_refunds from public,anon,authenticated,service_role;
grant select on txv_isolated_payments_private.sandbox_fee_refunds to service_role;
-- No write until Stripe application fee is independently bound to the original charge.
-- Future writer must lock original receipt and cap combined fee refunds at original fee.
-- Agent balances remain frozen pending approved reversal policy.



-- Source: sandbox-fee-refund-transaction.sql
-- REVIEW ONLY. No execution grants.

create table txv_isolated_payments_private.sandbox_application_fee_bindings (
 order_id uuid primary key references txv_isolated_payments_private.sandbox_payment_receipts(order_id) on delete restrict,
 application_fee_id text not null unique check(application_fee_id ~ '^fee_[A-Za-z0-9]+$')
);
alter table txv_isolated_payments_private.sandbox_application_fee_bindings enable row level security;
revoke all on txv_isolated_payments_private.sandbox_application_fee_bindings from public,anon,authenticated,service_role;
create function txv_isolated_payments_private.record_sandbox_fee_refund(p_order uuid,p_fee text,p_refund text,p_amount bigint)
returns text language plpgsql security invoker set search_path='' as $$
declare r txv_isolated_payments_private.sandbox_payment_receipts%rowtype;
 old txv_isolated_payments_private.sandbox_fee_refunds%rowtype;
 cumulative numeric;
begin
 select * into strict r from txv_isolated_payments_private.sandbox_payment_receipts where order_id=p_order for update;
 if not exists(select 1 from txv_isolated_payments_private.sandbox_application_fee_bindings where order_id=p_order and application_fee_id=p_fee) then raise exception 'FEE_NOT_BOUND'; end if;
 if p_amount is null or p_amount<=0 then raise exception 'INVALID_AMOUNT'; end if;
 select * into old from txv_isolated_payments_private.sandbox_fee_refunds where fee_refund_id=p_refund;
 if found then
 if old.order_id=p_order and old.application_fee_id=p_fee and old.amount_sen=p_amount then return 'already_recorded'; end if;
 raise exception 'FEE_REFUND_CONFLICT';
 end if;
 select coalesce(sum(amount_sen),0) into cumulative from txv_isolated_payments_private.sandbox_fee_refunds where order_id=p_order;
 if cumulative+p_amount>r.platform_fee_sen then raise exception 'FEE_REFUND_LIMIT'; end if;
 insert into txv_isolated_payments_private.sandbox_fee_refunds(fee_refund_id,order_id,application_fee_id,amount_sen) values(p_refund,p_order,p_fee,p_amount);
 return 'recorded';
end; $$;
revoke all on function txv_isolated_payments_private.record_sandbox_fee_refund(uuid,text,text,bigint) from public,anon,authenticated,service_role;
-- Enable only after server verifies Stripe fee, original charge, account, currency and sandbox mode.
-- No agent payout or reversal authorized by this transaction.



-- Source: sandbox-checkout-bind.sql
-- Isolated sandbox migration only. Caller must authenticate buyer and reserve order first.

create function public.txv_isolated_sandbox_checkout_bind(p_order uuid,p_account text,p_session text,p_item bigint,p_shipping bigint,p_agent boolean)
returns text language plpgsql security invoker set search_path='' as $$
declare b txv_isolated_payments_private.sandbox_checkout_bindings%rowtype;
begin
 if p_order is null or p_account is null or p_session is null or p_item is null or p_shipping is null or p_agent is null then raise exception 'INVALID_BINDING'; end if;
 insert into txv_isolated_payments_private.sandbox_checkout_bindings(order_id,stripe_account_id,stripe_session_id,item_sen,shipping_sen,agent_eligible)
 values(p_order,p_account,p_session,p_item,p_shipping,p_agent)
 on conflict(order_id) do nothing;
 if found then return 'bound'; end if;
 select * into strict b from txv_isolated_payments_private.sandbox_checkout_bindings where order_id=p_order for update;
 if b.status='pending' and b.stripe_account_id=p_account and b.stripe_session_id=p_session and b.item_sen=p_item and b.shipping_sen=p_shipping and b.agent_eligible=p_agent then return 'already_bound'; end if;
 raise exception 'BINDING_CONFLICT';
end $$;
revoke all on function public.txv_isolated_sandbox_checkout_bind(uuid,text,text,bigint,bigint,boolean) from public,anon,authenticated;
grant execute on function public.txv_isolated_sandbox_checkout_bind(uuid,text,text,bigint,bigint,boolean) to service_role;



-- Source: sandbox-inventory-reservation.sql
-- Sandbox only. Service caller must verify confirmed nonanonymous auth user.
-- No expiry/release until Stripe session cancellation is independently confirmed.

create table txv_isolated_payments_private.sandbox_inventory_reservations (
 order_id uuid primary key references txv_sandbox_business.orders(id) on delete restrict,
 listing_id uuid not null references txv_sandbox_business.listings(id) on delete restrict,
 buyer_id uuid not null references txv_sandbox_business.users(id) on delete restrict,
 seller_profile_id uuid not null references txv_sandbox_business.seller_profiles(id) on delete restrict,
 quantity integer not null check(quantity>0),
 item_sen bigint not null check(item_sen between 1 and 99999999),
 shipping_sen bigint not null check(shipping_sen between 0 and 99999999),
 check(item_sen+shipping_sen<=99999999),
 created_at timestamptz not null default now()
);
alter table txv_isolated_payments_private.sandbox_inventory_reservations enable row level security;
revoke all on txv_isolated_payments_private.sandbox_inventory_reservations from public,anon,authenticated;
grant select,insert on txv_isolated_payments_private.sandbox_inventory_reservations to service_role;
create function public.txv_isolated_sandbox_reserve_inventory(p_order uuid,p_auth_user uuid,p_listing uuid,p_quantity integer)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare b txv_sandbox_business.users%rowtype; o txv_sandbox_business.orders%rowtype; l txv_sandbox_business.listings%rowtype;
 d txv_sandbox_business.listing_details%rowtype; s txv_sandbox_business.seller_profiles%rowtype;
 r txv_isolated_payments_private.sandbox_inventory_reservations%rowtype;
 item numeric; shipping numeric;
begin
 if p_quantity is null or p_quantity<1 then raise exception 'INVALID_QUANTITY'; end if;
 select * into strict b from txv_sandbox_business.users where auth_user_id=p_auth_user for share;
 if b.status is distinct from 'active' or b.role is distinct from 'user' then raise exception 'BUYER_NOT_ELIGIBLE'; end if;
 select * into strict o from txv_sandbox_business.orders where id=p_order for update;
 if o.user_id is distinct from b.id or o.status is distinct from 'sandbox_reserved' then raise exception 'ORDER_NOT_ELIGIBLE'; end if;
 select * into r from txv_isolated_payments_private.sandbox_inventory_reservations where order_id=p_order;
 if found then
  if r.listing_id is distinct from p_listing or r.quantity is distinct from p_quantity or r.buyer_id is distinct from b.id then raise exception 'RESERVATION_CONFLICT'; end if;
  return to_jsonb(r);
 end if;
 select * into strict l from txv_sandbox_business.listings where id=p_listing for update;
 select * into strict d from txv_sandbox_business.listing_details where listing_id=p_listing for share;
 select * into strict s from txv_sandbox_business.seller_profiles where id=d.seller_id for share;
 if s.user_id=b.id then raise exception 'SELF_PURCHASE_BLOCKED'; end if;
 if s.status is distinct from 'approved' or s.verification_status is distinct from 'verified' then raise exception 'SELLER_NOT_ELIGIBLE'; end if;
 if not exists(select 1 from txv_sandbox_business.users u where u.id=s.user_id and u.status='active') then raise exception 'SELLER_NOT_ELIGIBLE'; end if;
 if l.status is distinct from 'active' or upper(l.currency) is distinct from 'MYR' or l.inventory is null or l.inventory<p_quantity then raise exception 'LISTING_NOT_AVAILABLE'; end if;
 item:=l.price*100*p_quantity; shipping:=d.shipping_fee*100;
 if item is null or shipping is null or item<>trunc(item) or shipping<>trunc(shipping) or item<=0 or shipping<0 or item+shipping>99999999 then raise exception 'INVALID_PRICE'; end if;
 if o.total is distinct from (item+shipping)/100 or upper(o.currency) is distinct from 'MYR' then raise exception 'ORDER_AMOUNT_MISMATCH'; end if;
 if not exists(select 1 from txv_sandbox_business.order_items i where i.order_id=p_order and i.listing_id=p_listing and i.quantity=p_quantity and i.unit_price=l.price) or (select count(*) from txv_sandbox_business.order_items where order_id=p_order)<>1 then raise exception 'ORDER_ITEMS_MISMATCH'; end if;
 update txv_sandbox_business.listings set inventory=inventory-p_quantity where id=p_listing;
 insert into txv_isolated_payments_private.sandbox_inventory_reservations(order_id,listing_id,buyer_id,seller_profile_id,quantity,item_sen,shipping_sen)
 values(p_order,p_listing,b.id,s.id,p_quantity,item::bigint,shipping::bigint) returning * into r;
 return to_jsonb(r);
end $$;
revoke all on function public.txv_isolated_sandbox_reserve_inventory(uuid,uuid,uuid,integer) from public,anon,authenticated;
grant execute on function public.txv_isolated_sandbox_reserve_inventory(uuid,uuid,uuid,integer) to service_role;



-- Source: sandbox-inventory-release.sql
-- Sandbox only. Keep RPC disabled until trusted Stripe expiry verification is wired.

create table txv_isolated_payments_private.sandbox_inventory_releases (
 order_id uuid primary key references txv_isolated_payments_private.sandbox_inventory_reservations(order_id) on delete restrict,
 released_at timestamptz not null default now()
);
alter table txv_isolated_payments_private.sandbox_inventory_releases enable row level security;
revoke all on txv_isolated_payments_private.sandbox_inventory_releases from public,anon,authenticated,service_role;
create function txv_isolated_payments_private.release_sandbox_inventory(p_order uuid,p_account text,p_session text)
returns text language plpgsql security invoker set search_path='' as $$
declare b txv_isolated_payments_private.sandbox_checkout_bindings%rowtype;
 r txv_isolated_payments_private.sandbox_inventory_reservations%rowtype;
begin
 -- Caller must independently retrieve the exact Stripe session and confirm expired and unpaid.
 perform 1 from txv_sandbox_business.orders where id=p_order for update;
 if not found then raise exception 'ORDER_NOT_FOUND'; end if;
 select * into strict b from txv_isolated_payments_private.sandbox_checkout_bindings where order_id=p_order for update;
 if b.stripe_account_id is distinct from p_account or b.stripe_session_id is distinct from p_session then raise exception 'CHECKOUT_MISMATCH'; end if;
 select * into strict r from txv_isolated_payments_private.sandbox_inventory_reservations where order_id=p_order;
 if b.status='paid' or exists(select 1 from txv_isolated_payments_private.sandbox_payment_receipts where order_id=p_order) then raise exception 'PAID_ORDER'; end if;
 if exists(select 1 from txv_isolated_payments_private.sandbox_inventory_releases where order_id=p_order) then return 'already_released'; end if;
 if b.status<>'pending' then raise exception 'ORDER_NOT_PENDING'; end if;
 update txv_sandbox_business.listings set inventory=inventory+r.quantity where id=r.listing_id;
 if not found then raise exception 'LISTING_NOT_FOUND'; end if;
 insert into txv_isolated_payments_private.sandbox_inventory_releases(order_id) values(p_order);
 update txv_isolated_payments_private.sandbox_checkout_bindings set status='cancelled' where order_id=p_order;
 update txv_sandbox_business.orders set status='sandbox_cancelled' where id=p_order;
 return 'released';
end $$;
revoke all on function txv_isolated_payments_private.release_sandbox_inventory(uuid,text,text) from public,anon,authenticated,service_role;



-- Source: sandbox-checkout-bind-hardening.sql
-- Apply after inventory reservation migration in isolated sandbox only.

create or replace function public.txv_isolated_sandbox_checkout_bind(p_order uuid,p_account text,p_session text,p_item bigint,p_shipping bigint,p_agent boolean)
returns text language plpgsql security invoker set search_path='' as $$
declare b txv_isolated_payments_private.sandbox_checkout_bindings%rowtype;
 r txv_isolated_payments_private.sandbox_inventory_reservations%rowtype;
 o txv_sandbox_business.orders%rowtype;
begin
 if p_order is null or p_account is null or p_session is null or p_item is null or p_shipping is null or p_agent is null then raise exception 'INVALID_BINDING'; end if;
 select * into strict o from txv_sandbox_business.orders where id=p_order for update;
 if o.status is distinct from 'sandbox_reserved' then raise exception 'ORDER_NOT_ELIGIBLE'; end if;
 select * into r from txv_isolated_payments_private.sandbox_inventory_reservations where order_id=p_order;
 if not found then raise exception 'RESERVATION_REQUIRED'; end if;
 if r.buyer_id is distinct from o.user_id or r.item_sen is distinct from p_item or r.shipping_sen is distinct from p_shipping or o.total is distinct from (p_item+p_shipping)::numeric/100 or upper(o.currency) is distinct from 'MYR' then raise exception 'RESERVATION_MISMATCH'; end if;
 if not exists(select 1 from txv_isolated_payments_private.stripe_seller_accounts a where a.seller_profile_id=r.seller_profile_id and a.stripe_account_id=p_account and a.livemode=false and a.country='MY') then raise exception 'SELLER_ACCOUNT_MISMATCH'; end if;
 -- Agent entitlement is not yet backed by trusted attribution; fail closed.
 if p_agent then raise exception 'AGENT_ATTRIBUTION_UNVERIFIED'; end if;
 insert into txv_isolated_payments_private.sandbox_checkout_bindings(order_id,stripe_account_id,stripe_session_id,item_sen,shipping_sen,agent_eligible)
 values(p_order,p_account,p_session,p_item,p_shipping,p_agent)
 on conflict(order_id) do nothing;
 if found then return 'bound'; end if;
 select * into strict b from txv_isolated_payments_private.sandbox_checkout_bindings where order_id=p_order for update;
 if b.status='pending' and b.stripe_account_id=p_account and b.stripe_session_id=p_session and b.item_sen=p_item and b.shipping_sen=p_shipping and b.agent_eligible=p_agent then return 'already_bound'; end if;
 raise exception 'BINDING_CONFLICT';
end $$;
revoke all on function public.txv_isolated_sandbox_checkout_bind(uuid,text,text,bigint,bigint,boolean) from public,anon,authenticated;
grant execute on function public.txv_isolated_sandbox_checkout_bind(uuid,text,text,bigint,bigint,boolean) to service_role;



-- Source: sandbox-checkout-preflight.sql
-- Draft only. Apply after reservation and hardened binding migrations in isolated CI.

create function public.txv_isolated_sandbox_checkout_preflight(p_order uuid,p_auth_user uuid,p_account text,p_item bigint,p_shipping bigint,p_agent boolean)
returns text language plpgsql security invoker set search_path='' as $$
declare o txv_sandbox_business.orders%rowtype; r txv_isolated_payments_private.sandbox_inventory_reservations%rowtype; u txv_sandbox_business.users%rowtype;
begin
 if p_order is null or p_auth_user is null or p_account is null or p_item is null or p_shipping is null or p_agent is distinct from false then raise exception 'INVALID_PREFLIGHT'; end if;
 select * into strict u from txv_sandbox_business.users where auth_user_id=p_auth_user for share;
 if u.status is distinct from 'active' or u.role is distinct from 'user' then raise exception 'BUYER_NOT_ELIGIBLE'; end if;
 select * into strict o from txv_sandbox_business.orders where id=p_order for update;
 if o.user_id is distinct from u.id or o.status is distinct from 'sandbox_reserved' then raise exception 'ORDER_NOT_ELIGIBLE'; end if;
 select * into strict r from txv_isolated_payments_private.sandbox_inventory_reservations where order_id=p_order;
 if r.buyer_id is distinct from u.id or r.item_sen is distinct from p_item or r.shipping_sen is distinct from p_shipping or o.total is distinct from (r.item_sen+r.shipping_sen)::numeric/100 or upper(o.currency) is distinct from 'MYR' then raise exception 'RESERVATION_MISMATCH'; end if;
 if not exists(select 1 from txv_isolated_payments_private.stripe_seller_accounts a where a.seller_profile_id=r.seller_profile_id and a.stripe_account_id=p_account and a.livemode=false and a.country='MY') then raise exception 'SELLER_ACCOUNT_MISMATCH'; end if;
 if exists(select 1 from txv_isolated_payments_private.sandbox_checkout_bindings b where b.order_id=p_order and (b.status<>'pending' or b.stripe_account_id<>p_account or b.item_sen<>p_item or b.shipping_sen<>p_shipping or b.agent_eligible)) then raise exception 'BINDING_CONFLICT'; end if;
 return 'eligible';
end $$;
revoke all on function public.txv_isolated_sandbox_checkout_preflight(uuid,uuid,text,bigint,bigint,boolean) from public,anon,authenticated;
grant execute on function public.txv_isolated_sandbox_checkout_preflight(uuid,uuid,text,bigint,bigint,boolean) to service_role;


-- Apply only after isolated-demo-bootstrap.sql and isolated-demo-payment.sql.
-- Include in the same outer transaction as both scripts (strip their transaction delimiters).
-- Requires real Supabase Auth; CI must provide a disposable auth.users fixture.
alter table txv_sandbox_business.users
 add constraint txv_isolated_auth_user_fk foreign key(auth_user_id)
 references auth.users(id) on delete restrict;
-- No direct authenticated writes. Identity provisioning remains server-only.

COMMIT;
