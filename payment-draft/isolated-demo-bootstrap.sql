-- Draft: dedicated sandbox schema, no changes to existing public business tables.
-- Existing payment RPCs must be adapted to this schema before deployment.
begin;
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
commit;
