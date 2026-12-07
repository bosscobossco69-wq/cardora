-- Disposable CI database only. Minimal fixtures, never production.
create role anon;
create role authenticated;
create role service_role bypassrls;
create table public.orders(id uuid primary key);
create table public.seller_profiles(id uuid primary key);

create table public.users(id uuid primary key,auth_user_id uuid unique,status text,role text);
alter table public.orders add column user_id uuid references public.users(id),add column status text,add column total numeric,add column currency text;
alter table public.seller_profiles add column user_id uuid references public.users(id),add column status text,add column verification_status text;
create table public.listings(id uuid primary key,status text,currency text,inventory integer check(inventory>=0),price numeric check(price>0));
create table public.listing_details(listing_id uuid primary key references public.listings(id),seller_id uuid references public.seller_profiles(id),shipping_fee numeric);
create table public.order_items(id uuid primary key default gen_random_uuid(),order_id uuid references public.orders(id),listing_id uuid references public.listings(id),quantity integer,unit_price numeric);
grant select,update on public.users,public.orders,public.listings,public.listing_details,public.seller_profiles to service_role;
grant select on public.order_items to service_role;
