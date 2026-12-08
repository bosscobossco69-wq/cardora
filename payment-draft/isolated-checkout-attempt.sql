-- Install and wire before exposing checkout. Existing reservations without markers
-- are not evidence that no Stripe request was sent.
begin;
create table txv_isolated_payments_private.checkout_attempts(
 order_id uuid primary key references txv_isolated_payments_private.sandbox_inventory_reservations(order_id),
 account_id text not null check(account_id ~ '^acct_[A-Za-z0-9]+$'),
 item_sen bigint not null check(item_sen>0),
 shipping_sen bigint not null check(shipping_sen>=0),
 created_at timestamptz not null default now()
);
alter table txv_isolated_payments_private.checkout_attempts enable row level security;
revoke all on txv_isolated_payments_private.checkout_attempts from public,anon,authenticated;
grant select,insert on txv_isolated_payments_private.checkout_attempts to service_role;
create function public.txv_isolated_sandbox_begin_attempt(p_order uuid,p_auth_user uuid,p_account text,p_item bigint,p_shipping bigint)
returns text language plpgsql security invoker set search_path='' as $$
declare a txv_isolated_payments_private.checkout_attempts%rowtype;
begin
 if public.txv_isolated_sandbox_checkout_preflight(p_order,p_auth_user,p_account,p_item,p_shipping,false) is distinct from 'eligible' then raise exception 'CHECKOUT_NOT_ELIGIBLE'; end if;
 insert into txv_isolated_payments_private.checkout_attempts(order_id,account_id,item_sen,shipping_sen)
 values(p_order,p_account,p_item,p_shipping) on conflict(order_id) do nothing;
 select * into strict a from txv_isolated_payments_private.checkout_attempts where order_id=p_order;
 if a.account_id is distinct from p_account or a.item_sen is distinct from p_item or a.shipping_sen is distinct from p_shipping then raise exception 'ATTEMPT_CONFLICT'; end if;
 -- Stripe may prune idempotency keys after 24 hours. Never retry indefinitely.
 if a.created_at < now()-interval '12 hours' then raise exception 'ATTEMPT_RECONCILIATION_REQUIRED'; end if;
 return 'eligible';
end $$;
revoke all on function public.txv_isolated_sandbox_begin_attempt(uuid,uuid,text,bigint,bigint) from public,anon,authenticated;
grant execute on function public.txv_isolated_sandbox_begin_attempt(uuid,uuid,text,bigint,bigint) to service_role;
commit;
