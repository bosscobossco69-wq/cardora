-- Disposable CI database only. Minimal fixtures, never production.
create role anon;
create role authenticated;
create role service_role bypassrls;
create table public.orders(id uuid primary key);
create table public.seller_profiles(id uuid primary key);
