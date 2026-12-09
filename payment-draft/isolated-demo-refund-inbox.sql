-- Disposable database draft; no hosted migration or runtime grants.
begin;
create table txv_isolated_payments_private.refund_inbox(
 event_id text primary key check(event_id ~ '^evt_[A-Za-z0-9]+$'),
 account_id text not null check(account_id ~ '^acct_[A-Za-z0-9]+$'),
 refund_id text not null check(refund_id ~ '^re_[A-Za-z0-9]+$'),
 payment_intent_id text not null check(payment_intent_id ~ '^pi_[A-Za-z0-9]+$'),
 amount_sen bigint not null check(amount_sen between 1 and 99999999),
 refund_status text not null check(refund_status in ('pending','requires_action','succeeded','failed','canceled')),
 event_type text not null check(event_type in ('refund.created','refund.updated','refund.failed')),
 event_created bigint not null check(event_created>0),
 received_at timestamptz not null default now()
);
alter table txv_isolated_payments_private.refund_inbox enable row level security;
revoke all on txv_isolated_payments_private.refund_inbox from public,anon,authenticated,service_role;
create index refund_inbox_payment_idx on txv_isolated_payments_private.refund_inbox(account_id,payment_intent_id);
create function txv_isolated_payments_private.store_refund_event_draft(
 p_event text,p_account text,p_refund text,p_intent text,p_amount bigint,p_status text,p_type text,p_created bigint
) returns text language plpgsql security invoker set search_path='' as $fn$
declare existing txv_isolated_payments_private.refund_inbox%rowtype;
begin
 insert into txv_isolated_payments_private.refund_inbox(event_id,account_id,refund_id,payment_intent_id,amount_sen,refund_status,event_type,event_created)
 values(p_event,p_account,p_refund,p_intent,p_amount,p_status,p_type,p_created)
 on conflict(event_id) do nothing;
 if found then return 'stored'; end if;
 select * into strict existing from txv_isolated_payments_private.refund_inbox where event_id=p_event;
 if row(existing.account_id,existing.refund_id,existing.payment_intent_id,existing.amount_sen,existing.refund_status,existing.event_type,existing.event_created)
 is distinct from row(p_account,p_refund,p_intent,p_amount,p_status,p_type,p_created) then raise exception 'REFUND_EVENT_CONFLICT'; end if;
 return 'duplicate';
end $fn$;
revoke all on function txv_isolated_payments_private.store_refund_event_draft(text,text,text,text,bigint,text,text,bigint) from public,anon,authenticated,service_role;
commit;
