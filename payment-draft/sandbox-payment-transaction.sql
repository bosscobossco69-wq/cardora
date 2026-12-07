-- REVIEW ONLY. Isolated sandbox order binding; no public order status changes.
begin;
create table txv_payments_private.sandbox_checkout_bindings (
 order_id uuid primary key references public.orders(id) on delete restrict,
 stripe_account_id text not null check (stripe_account_id ~ '^acct_[A-Za-z0-9]+$'),
 stripe_session_id text not null unique check (stripe_session_id ~ '^cs_test_[A-Za-z0-9]+$'),
 item_sen bigint not null check (item_sen between 1 and 99999999),
 shipping_sen bigint not null check (shipping_sen between 0 and 99999999),
 agent_eligible boolean not null,
 status text not null default 'pending' check (status in ('pending','paid','cancelled')),
 check (item_sen + shipping_sen <= 99999999)
);
alter table txv_payments_private.sandbox_checkout_bindings enable row level security;
revoke all on txv_payments_private.sandbox_checkout_bindings from public, anon, authenticated;
grant select,insert,update on txv_payments_private.sandbox_checkout_bindings to service_role;
create function txv_payments_private.record_sandbox_payment(
 p_order uuid,p_account text,p_session text,p_intent text,p_event text,p_amount bigint
) returns text language plpgsql security invoker set search_path = '' as $$
declare b txv_payments_private.sandbox_checkout_bindings%rowtype;
 f bigint;
begin
 -- Caller must verify raw signature and paid Stripe session before invocation.
 select * into strict b from txv_payments_private.sandbox_checkout_bindings where order_id=p_order for update;
 if p_account is distinct from b.stripe_account_id or p_session is distinct from b.stripe_session_id
 or p_amount is distinct from b.item_sen+b.shipping_sen then raise exception 'CHECKOUT_MISMATCH'; end if;
 if b.status='paid' then
 if exists(select 1 from txv_payments_private.sandbox_payment_receipts r where r.order_id=p_order and r.stripe_payment_intent_id=p_intent and r.stripe_session_id=p_session and r.stripe_account_id=p_account) then return 'already_paid'; end if;
 raise exception 'PAYMENT_CONFLICT';
 end if;
 if b.status<>'pending' then raise exception 'ORDER_NOT_PENDING'; end if;
 f := (b.item_sen*5+50)/100;
 insert into txv_payments_private.sandbox_payment_receipts(order_id,stripe_account_id,stripe_session_id,stripe_payment_intent_id,stripe_event_id,currency,livemode,item_sen,shipping_sen,total_sen,platform_fee_sen,agent_eligible,agent_fee_sen)
 values(p_order,p_account,p_session,p_intent,p_event,'myr',false,b.item_sen,b.shipping_sen,p_amount,f,b.agent_eligible,case when b.agent_eligible then (f*25+50)/100 else 0 end);
 update txv_payments_private.sandbox_checkout_bindings set status='paid' where order_id=p_order;
 return 'recorded';
end; $$;
revoke all on function txv_payments_private.record_sandbox_payment(uuid,text,text,text,text,bigint) from public,anon,authenticated;
grant execute on function txv_payments_private.record_sandbox_payment(uuid,text,text,text,text,bigint) to service_role;
commit;
