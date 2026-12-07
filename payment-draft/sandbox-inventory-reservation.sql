-- Sandbox only. Service caller must verify confirmed nonanonymous auth user.
-- No expiry/release until Stripe session cancellation is independently confirmed.
begin;
create table txv_payments_private.sandbox_inventory_reservations (
 order_id uuid primary key references public.orders(id) on delete restrict,
 listing_id uuid not null references public.listings(id) on delete restrict,
 buyer_id uuid not null references public.users(id) on delete restrict,
 seller_profile_id uuid not null references public.seller_profiles(id) on delete restrict,
 quantity integer not null check(quantity>0),
 item_sen bigint not null check(item_sen between 1 and 99999999),
 shipping_sen bigint not null check(shipping_sen between 0 and 99999999),
 check(item_sen+shipping_sen<=99999999),
 created_at timestamptz not null default now()
);
alter table txv_payments_private.sandbox_inventory_reservations enable row level security;
revoke all on txv_payments_private.sandbox_inventory_reservations from public,anon,authenticated;
grant select,insert on txv_payments_private.sandbox_inventory_reservations to service_role;
create function public.txv_sandbox_reserve_inventory(p_order uuid,p_auth_user uuid,p_listing uuid,p_quantity integer)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare b public.users%rowtype; o public.orders%rowtype; l public.listings%rowtype;
 d public.listing_details%rowtype; s public.seller_profiles%rowtype;
 r txv_payments_private.sandbox_inventory_reservations%rowtype;
 item numeric; shipping numeric;
begin
 if p_quantity is null or p_quantity<1 then raise exception 'INVALID_QUANTITY'; end if;
 select * into strict b from public.users where auth_user_id=p_auth_user for share;
 if b.status is distinct from 'active' or b.role is distinct from 'user' then raise exception 'BUYER_NOT_ELIGIBLE'; end if;
 select * into strict o from public.orders where id=p_order for update;
 if o.user_id is distinct from b.id or o.status is distinct from 'sandbox_reserved' then raise exception 'ORDER_NOT_ELIGIBLE'; end if;
 select * into r from txv_payments_private.sandbox_inventory_reservations where order_id=p_order;
 if found then
  if r.listing_id is distinct from p_listing or r.quantity is distinct from p_quantity or r.buyer_id is distinct from b.id then raise exception 'RESERVATION_CONFLICT'; end if;
  return to_jsonb(r);
 end if;
 select * into strict l from public.listings where id=p_listing for update;
 select * into strict d from public.listing_details where listing_id=p_listing for share;
 select * into strict s from public.seller_profiles where id=d.seller_id for share;
 if s.user_id=b.id then raise exception 'SELF_PURCHASE_BLOCKED'; end if;
 if s.status is distinct from 'approved' or s.verification_status is distinct from 'verified' then raise exception 'SELLER_NOT_ELIGIBLE'; end if;
 if not exists(select 1 from public.users u where u.id=s.user_id and u.status='active') then raise exception 'SELLER_NOT_ELIGIBLE'; end if;
 if l.status is distinct from 'active' or upper(l.currency) is distinct from 'MYR' or l.inventory is null or l.inventory<p_quantity then raise exception 'LISTING_NOT_AVAILABLE'; end if;
 item:=l.price*100*p_quantity; shipping:=d.shipping_fee*100;
 if item is null or shipping is null or item<>trunc(item) or shipping<>trunc(shipping) or item<=0 or shipping<0 or item+shipping>99999999 then raise exception 'INVALID_PRICE'; end if;
 if o.total is distinct from (item+shipping)/100 or upper(o.currency) is distinct from 'MYR' then raise exception 'ORDER_AMOUNT_MISMATCH'; end if;
 if not exists(select 1 from public.order_items i where i.order_id=p_order and i.listing_id=p_listing and i.quantity=p_quantity and i.unit_price=l.price) or (select count(*) from public.order_items where order_id=p_order)<>1 then raise exception 'ORDER_ITEMS_MISMATCH'; end if;
 update public.listings set inventory=inventory-p_quantity where id=p_listing;
 insert into txv_payments_private.sandbox_inventory_reservations(order_id,listing_id,buyer_id,seller_profile_id,quantity,item_sen,shipping_sen)
 values(p_order,p_listing,b.id,s.id,p_quantity,item::bigint,shipping::bigint) returning * into r;
 return to_jsonb(r);
end $$;
revoke all on function public.txv_sandbox_reserve_inventory(uuid,uuid,uuid,integer) from public,anon,authenticated;
grant execute on function public.txv_sandbox_reserve_inventory(uuid,uuid,uuid,integer) to service_role;
commit;
