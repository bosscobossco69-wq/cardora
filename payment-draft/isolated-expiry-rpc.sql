-- Do not install until expiry worker and its credentials are reviewed.
begin;
create function public.txv_isolated_sandbox_expiry_lookup(p_order uuid)
returns jsonb language sql security invoker set search_path='' as $$
 select jsonb_build_object('orderId',b.order_id,'accountId',b.stripe_account_id,'sessionId',b.stripe_session_id,'amountSen',b.item_sen+b.shipping_sen)
 from txv_isolated_payments_private.sandbox_checkout_bindings b
 where b.order_id=p_order and b.status in ('pending','cancelled')
 and not exists(select 1 from txv_isolated_payments_private.sandbox_payment_receipts r where r.order_id=b.order_id);
$$;
revoke all on function public.txv_isolated_sandbox_expiry_lookup(uuid) from public,anon,authenticated;
grant execute on function public.txv_isolated_sandbox_expiry_lookup(uuid) to service_role;
-- Release remains disabled for all API roles until the worker is deployed.
-- The existing private release function performs atomic stock restoration.
create function public.txv_isolated_sandbox_expiry_release(p_order uuid,p_account text,p_session text)
returns text language sql security invoker set search_path='' as $$
 select txv_isolated_payments_private.release_sandbox_inventory(p_order,p_account,p_session);
$$;
revoke all on function public.txv_isolated_sandbox_expiry_release(uuid,text,text) from public,anon,authenticated,service_role;
commit;
