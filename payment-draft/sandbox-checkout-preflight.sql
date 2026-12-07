-- Draft only. Apply after reservation and hardened binding migrations in isolated CI.
begin;
create function public.txv_sandbox_checkout_preflight(p_order uuid,p_auth_user uuid,p_account text,p_item bigint,p_shipping bigint,p_agent boolean)
returns text language plpgsql security invoker set search_path='' as $$
declare o public.orders%rowtype; r txv_payments_private.sandbox_inventory_reservations%rowtype; u public.users%rowtype;
begin
 if p_order is null or p_auth_user is null or p_account is null or p_item is null or p_shipping is null or p_agent is distinct from false then raise exception 'INVALID_PREFLIGHT'; end if;
 select * into strict u from public.users where auth_user_id=p_auth_user for share;
 if u.status is distinct from 'active' or u.role is distinct from 'user' then raise exception 'BUYER_NOT_ELIGIBLE'; end if;
 select * into strict o from public.orders where id=p_order for update;
 if o.user_id is distinct from u.id or o.status is distinct from 'sandbox_reserved' then raise exception 'ORDER_NOT_ELIGIBLE'; end if;
 select * into strict r from txv_payments_private.sandbox_inventory_reservations where order_id=p_order;
 if r.buyer_id is distinct from u.id or r.item_sen is distinct from p_item or r.shipping_sen is distinct from p_shipping or o.total is distinct from (r.item_sen+r.shipping_sen)::numeric/100 or upper(o.currency) is distinct from 'MYR' then raise exception 'RESERVATION_MISMATCH'; end if;
 if not exists(select 1 from txv_payments_private.stripe_seller_accounts a where a.seller_profile_id=r.seller_profile_id and a.stripe_account_id=p_account and a.livemode=false and a.country='MY') then raise exception 'SELLER_ACCOUNT_MISMATCH'; end if;
 if exists(select 1 from txv_payments_private.sandbox_checkout_bindings b where b.order_id=p_order and (b.status<>'pending' or b.stripe_account_id<>p_account or b.item_sen<>p_item or b.shipping_sen<>p_shipping or b.agent_eligible)) then raise exception 'BINDING_CONFLICT'; end if;
 return 'eligible';
end $$;
revoke all on function public.txv_sandbox_checkout_preflight(uuid,uuid,text,bigint,bigint,boolean) from public,anon,authenticated;
grant execute on function public.txv_sandbox_checkout_preflight(uuid,uuid,text,bigint,bigint,boolean) to service_role;
commit;
