-- Apply after inventory reservation migration in isolated sandbox only.
begin;
create or replace function public.txv_sandbox_checkout_bind(p_order uuid,p_account text,p_session text,p_item bigint,p_shipping bigint,p_agent boolean)
returns text language plpgsql security invoker set search_path='' as $$
declare b txv_payments_private.sandbox_checkout_bindings%rowtype;
 r txv_payments_private.sandbox_inventory_reservations%rowtype;
 o public.orders%rowtype;
begin
 if p_order is null or p_account is null or p_session is null or p_item is null or p_shipping is null or p_agent is null then raise exception 'INVALID_BINDING'; end if;
 select * into strict o from public.orders where id=p_order for update;
 if o.status is distinct from 'sandbox_reserved' then raise exception 'ORDER_NOT_ELIGIBLE'; end if;
 select * into r from txv_payments_private.sandbox_inventory_reservations where order_id=p_order;
 if not found then raise exception 'RESERVATION_REQUIRED'; end if;
 if r.buyer_id is distinct from o.user_id or r.item_sen is distinct from p_item or r.shipping_sen is distinct from p_shipping or o.total is distinct from (p_item+p_shipping)::numeric/100 or upper(o.currency) is distinct from 'MYR' then raise exception 'RESERVATION_MISMATCH'; end if;
 if not exists(select 1 from txv_payments_private.stripe_seller_accounts a where a.seller_profile_id=r.seller_profile_id and a.stripe_account_id=p_account and a.livemode=false and a.country='MY') then raise exception 'SELLER_ACCOUNT_MISMATCH'; end if;
 -- Agent entitlement is not yet backed by trusted attribution; fail closed.
 if p_agent then raise exception 'AGENT_ATTRIBUTION_UNVERIFIED'; end if;
 insert into txv_payments_private.sandbox_checkout_bindings(order_id,stripe_account_id,stripe_session_id,item_sen,shipping_sen,agent_eligible)
 values(p_order,p_account,p_session,p_item,p_shipping,p_agent)
 on conflict(order_id) do nothing;
 if found then return 'bound'; end if;
 select * into strict b from txv_payments_private.sandbox_checkout_bindings where order_id=p_order for update;
 if b.status='pending' and b.stripe_account_id=p_account and b.stripe_session_id=p_session and b.item_sen=p_item and b.shipping_sen=p_shipping and b.agent_eligible=p_agent then return 'already_bound'; end if;
 raise exception 'BINDING_CONFLICT';
end $$;
revoke all on function public.txv_sandbox_checkout_bind(uuid,text,text,bigint,bigint,boolean) from public,anon,authenticated;
grant execute on function public.txv_sandbox_checkout_bind(uuid,text,text,bigint,bigint,boolean) to service_role;
commit;
