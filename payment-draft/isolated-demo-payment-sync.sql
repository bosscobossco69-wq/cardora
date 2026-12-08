-- Isolated migration draft only. No hosted execution or new runtime grants.
begin;
create table txv_isolated_payments_private.processed_payment_events(
 event_id text primary key check(event_id ~ '^evt_[A-Za-z0-9]+$'),
 order_id uuid not null references txv_isolated_payments_private.sandbox_payment_receipts(order_id),
 recorded_at timestamptz not null default now()
);
alter table txv_isolated_payments_private.processed_payment_events enable row level security;
revoke all on txv_isolated_payments_private.processed_payment_events from public,anon,authenticated,service_role;
create function txv_isolated_payments_private.sync_verified_payment_draft(
 p_order uuid,p_account text,p_session text,p_intent text,p_event text,p_amount bigint
) returns text language plpgsql security invoker set search_path='' as $fn$
declare o txv_sandbox_business.orders%rowtype;
 result text; existing_order uuid;
begin
 if p_event is null or p_event !~ '^evt_[A-Za-z0-9]+$' or p_intent is null or p_intent !~ '^pi_[A-Za-z0-9]+$' then raise exception 'INVALID_EVENT'; end if;
 select * into strict o from txv_sandbox_business.orders where id=p_order for update;
 if o.status not in ('sandbox_reserved','sandbox_paid') or o.currency is distinct from 'MYR' or o.total is distinct from p_amount::numeric/100 then raise exception 'ORDER_PAYMENT_MISMATCH'; end if;
 result:=txv_isolated_payments_private.record_sandbox_payment(p_order,p_account,p_session,p_intent,p_event,p_amount);
 if o.status='sandbox_paid' and result<>'already_paid' then raise exception 'ORDER_RECEIPT_CONFLICT'; end if;
 insert into txv_isolated_payments_private.processed_payment_events(event_id,order_id) values(p_event,p_order) on conflict(event_id) do nothing;
 select order_id into strict existing_order from txv_isolated_payments_private.processed_payment_events where event_id=p_event;
 if existing_order is distinct from p_order then raise exception 'EVENT_ORDER_CONFLICT'; end if;
 update txv_sandbox_business.orders set status='sandbox_paid' where id=p_order and status='sandbox_reserved';
 return result;
end $fn$;
revoke all on function txv_isolated_payments_private.sync_verified_payment_draft(uuid,text,text,text,text,bigint) from public,anon,authenticated,service_role;
-- Existing RPC remains unchanged until transaction tests and privilege review pass.
commit;
