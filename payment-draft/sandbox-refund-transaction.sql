-- REVIEW ONLY. Record verified refund snapshots, not refund requests.
-- Fee refunds are reconciled separately because Stripe may report them independently.
begin;
create function txv_payments_private.record_sandbox_refund(
 p_order uuid,p_account text,p_intent text,p_refund text,p_event text,p_amount bigint,p_fee_refund bigint
) returns text language plpgsql security invoker set search_path='' as $$
declare r txv_payments_private.sandbox_payment_receipts%rowtype;
 old txv_payments_private.sandbox_refund_receipts%rowtype;
 total_refunded numeric; fee_refunded numeric;
begin
 select * into strict r from txv_payments_private.sandbox_payment_receipts where order_id=p_order for update;
 if p_account is distinct from r.stripe_account_id or p_intent is distinct from r.stripe_payment_intent_id then raise exception 'REFUND_CONTEXT_MISMATCH'; end if;
 if p_amount is null or p_amount<=0 or p_fee_refund is distinct from 0::bigint then raise exception 'INVALID_OR_UNRECONCILED_REFUND'; end if;
 select * into old from txv_payments_private.sandbox_refund_receipts where stripe_refund_id=p_refund;
 if found then
 if old.order_id=p_order and old.refund_sen=p_amount and old.application_fee_refunded_sen=0 then return 'already_recorded'; end if;
 raise exception 'REFUND_CONFLICT';
 end if;
 select coalesce(sum(refund_sen),0),coalesce(sum(application_fee_refunded_sen),0) into total_refunded,fee_refunded from txv_payments_private.sandbox_refund_receipts where order_id=p_order;
 if total_refunded+p_amount>r.total_sen or fee_refunded>r.platform_fee_sen then raise exception 'REFUND_LIMIT_EXCEEDED'; end if;
 insert into txv_payments_private.sandbox_refund_receipts(stripe_refund_id,order_id,stripe_event_id,refund_sen,application_fee_refunded_sen,currency,livemode)
 values(p_refund,p_order,p_event,p_amount,0,'myr',false);
 return 'recorded';
end; $$;
revoke all on function txv_payments_private.record_sandbox_refund(uuid,text,text,text,text,bigint,bigint) from public,anon,authenticated,service_role;
-- Intentionally disabled: fee refund reconciliation and verified Stripe refund adapter
-- must be completed before granting execution or insert permissions.
commit;
