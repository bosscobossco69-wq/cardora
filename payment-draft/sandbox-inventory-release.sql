-- Sandbox only. Keep RPC disabled until trusted Stripe expiry verification is wired.
begin;
create table txv_payments_private.sandbox_inventory_releases (
 order_id uuid primary key references txv_payments_private.sandbox_inventory_reservations(order_id) on delete restrict,
 released_at timestamptz not null default now()
);
alter table txv_payments_private.sandbox_inventory_releases enable row level security;
revoke all on txv_payments_private.sandbox_inventory_releases from public,anon,authenticated,service_role;
create function txv_payments_private.release_sandbox_inventory(p_order uuid,p_account text,p_session text)
returns text language plpgsql security invoker set search_path='' as $$
declare b txv_payments_private.sandbox_checkout_bindings%rowtype;
 r txv_payments_private.sandbox_inventory_reservations%rowtype;
begin
 -- Caller must independently retrieve the exact Stripe session and confirm expired and unpaid.
 perform 1 from public.orders where id=p_order for update;
 if not found then raise exception 'ORDER_NOT_FOUND'; end if;
 select * into strict b from txv_payments_private.sandbox_checkout_bindings where order_id=p_order for update;
 if b.stripe_account_id is distinct from p_account or b.stripe_session_id is distinct from p_session then raise exception 'CHECKOUT_MISMATCH'; end if;
 select * into strict r from txv_payments_private.sandbox_inventory_reservations where order_id=p_order;
 if b.status='paid' or exists(select 1 from txv_payments_private.sandbox_payment_receipts where order_id=p_order) then raise exception 'PAID_ORDER'; end if;
 if exists(select 1 from txv_payments_private.sandbox_inventory_releases where order_id=p_order) then return 'already_released'; end if;
 if b.status<>'pending' then raise exception 'ORDER_NOT_PENDING'; end if;
 update public.listings set inventory=inventory+r.quantity where id=r.listing_id;
 if not found then raise exception 'LISTING_NOT_FOUND'; end if;
 insert into txv_payments_private.sandbox_inventory_releases(order_id) values(p_order);
 update txv_payments_private.sandbox_checkout_bindings set status='cancelled' where order_id=p_order;
 update public.orders set status='sandbox_cancelled' where id=p_order;
 return 'released';
end $$;
revoke all on function txv_payments_private.release_sandbox_inventory(uuid,text,text) from public,anon,authenticated,service_role;
commit;
