-- Isolated sandbox migration only. Caller must authenticate buyer and reserve order first.
begin;
create function public.txv_sandbox_checkout_bind(p_order uuid,p_account text,p_session text,p_item bigint,p_shipping bigint,p_agent boolean)
returns text language plpgsql security invoker set search_path='' as $$
declare b txv_payments_private.sandbox_checkout_bindings%rowtype;
begin
 if p_order is null or p_account is null or p_session is null or p_item is null or p_shipping is null or p_agent is null then raise exception 'INVALID_BINDING'; end if;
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
