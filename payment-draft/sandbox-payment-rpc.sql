-- REVIEW ONLY. Apply after sandbox-payment-transaction.sql in an isolated test database.
begin;
create function public.txv_sandbox_checkout_lookup(p_session text,p_account text)
returns table("orderId" uuid,"accountId" text,"sessionId" text,"amountSen" bigint)
language sql stable security invoker set search_path='' as $$
 select b.order_id,b.stripe_account_id,b.stripe_session_id,b.item_sen+b.shipping_sen
 from txv_payments_private.sandbox_checkout_bindings b
 where b.stripe_session_id=p_session and b.stripe_account_id=p_account
 and b.status in ('pending','paid');
$$;
revoke all on function public.txv_sandbox_checkout_lookup(text,text) from public,anon,authenticated;
grant execute on function public.txv_sandbox_checkout_lookup(text,text) to service_role;
create function public.txv_sandbox_payment_record(p_order uuid,p_account text,p_session text,p_intent text,p_event text,p_amount bigint)
returns text language sql security invoker set search_path='' as $$
 select txv_payments_private.record_sandbox_payment(p_order,p_account,p_session,p_intent,p_event,p_amount);
$$;
revoke all on function public.txv_sandbox_payment_record(uuid,text,text,text,text,bigint) from public,anon,authenticated;
grant execute on function public.txv_sandbox_payment_record(uuid,text,text,text,text,bigint) to service_role;
-- Verify actual grants, schema exposure and RLS in isolated test DB before use.
-- Only verified server webhook may invoke the recording wrapper.
commit;
