-- REVIEW ONLY. No execution grants.
begin;
create table txv_payments_private.sandbox_application_fee_bindings (
 order_id uuid primary key references txv_payments_private.sandbox_payment_receipts(order_id) on delete restrict,
 application_fee_id text not null unique check(application_fee_id ~ '^fee_[A-Za-z0-9]+$')
);
alter table txv_payments_private.sandbox_application_fee_bindings enable row level security;
revoke all on txv_payments_private.sandbox_application_fee_bindings from public,anon,authenticated,service_role;
create function txv_payments_private.record_sandbox_fee_refund(p_order uuid,p_fee text,p_refund text,p_amount bigint)
returns text language plpgsql security invoker set search_path='' as $$
declare r txv_payments_private.sandbox_payment_receipts%rowtype;
 old txv_payments_private.sandbox_fee_refunds%rowtype;
 cumulative numeric;
begin
 select * into strict r from txv_payments_private.sandbox_payment_receipts where order_id=p_order for update;
 if not exists(select 1 from txv_payments_private.sandbox_application_fee_bindings where order_id=p_order and application_fee_id=p_fee) then raise exception 'FEE_NOT_BOUND'; end if;
 if p_amount is null or p_amount<=0 then raise exception 'INVALID_AMOUNT'; end if;
 select * into old from txv_payments_private.sandbox_fee_refunds where fee_refund_id=p_refund;
 if found then
 if old.order_id=p_order and old.application_fee_id=p_fee and old.amount_sen=p_amount then return 'already_recorded'; end if;
 raise exception 'FEE_REFUND_CONFLICT';
 end if;
 select coalesce(sum(amount_sen),0) into cumulative from txv_payments_private.sandbox_fee_refunds where order_id=p_order;
 if cumulative+p_amount>r.platform_fee_sen then raise exception 'FEE_REFUND_LIMIT'; end if;
 insert into txv_payments_private.sandbox_fee_refunds(fee_refund_id,order_id,application_fee_id,amount_sen) values(p_refund,p_order,p_fee,p_amount);
 return 'recorded';
end; $$;
revoke all on function txv_payments_private.record_sandbox_fee_refund(uuid,text,text,bigint) from public,anon,authenticated,service_role;
-- Enable only after server verifies Stripe fee, original charge, account, currency and sandbox mode.
-- No agent payout or reversal authorized by this transaction.
commit;
