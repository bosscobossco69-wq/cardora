-- Owner-only draft. Receipt ingestion is intentionally not implemented.
begin;
create table txv_sandbox_business.point_consumption_receipts(
 order_id uuid primary key references txv_sandbox_business.point_checkout_bindings(order_id),
 payment_intent_id text not null unique check(payment_intent_id ~ '^pi_[A-Za-z0-9]+$'),
 stripe_event_id text not null unique check(stripe_event_id ~ '^evt_[A-Za-z0-9]+$'),
 stripe_account_id text not null,
 stripe_session_id text not null,
 amount_received_sen bigint not null check(amount_received_sen>0),
 application_fee_sen bigint not null check(application_fee_sen>=0),
 currency text not null check(currency='myr'),
 livemode boolean not null check(livemode=false),
 created_at timestamptz not null default now()
);
alter table txv_sandbox_business.point_consumption_receipts enable row level security;
revoke all on txv_sandbox_business.point_consumption_receipts from public,anon,authenticated,service_role;
create function txv_sandbox_business.consume_reserved_points_draft(p_order uuid,p_user uuid)
returns boolean language plpgsql security invoker set search_path=pg_catalog as $fn$
declare d txv_sandbox_business.point_redemptions%rowtype; b txv_sandbox_business.point_checkout_bindings%rowtype; r txv_sandbox_business.point_consumption_receipts%rowtype; o txv_sandbox_business.orders%rowtype;
begin
 perform 1 from txv_sandbox_business.users where id=p_user for update;
 if not found then raise exception 'USER_MISSING'; end if;
 select * into strict o from txv_sandbox_business.orders where id=p_order for update;
 if o.user_id is distinct from p_user or o.status='sandbox_cancelled' then raise exception 'ORDER_NOT_ELIGIBLE'; end if;
 select * into strict d from txv_sandbox_business.point_redemptions where order_id=p_order for update;
 select * into strict b from txv_sandbox_business.point_checkout_bindings where order_id=p_order for update;
 select * into strict r from txv_sandbox_business.point_consumption_receipts where order_id=p_order for update;
 if d.user_id is distinct from p_user or d.discount_sen<>b.discount_sen or r.stripe_account_id<>b.stripe_account_id or r.stripe_session_id<>b.stripe_session_id or r.amount_received_sen<>b.charge_sen or r.application_fee_sen<>b.adjusted_fee_sen then raise exception 'RECEIPT_MISMATCH'; end if;
 if d.state='consumed' then return false; end if;
 if d.state<>'reserved' then raise exception 'POINTS_NOT_RESERVED'; end if;
 update txv_sandbox_business.point_redemptions set state='consumed' where order_id=p_order;
 return true;
end $fn$;
revoke all on function txv_sandbox_business.consume_reserved_points_draft(uuid,uuid) from public,anon,authenticated,service_role;
-- No receipt writer, no runtime grants. Must integrate verified webhook, cancellation
-- locking, funding policy and order settlement before activation.
commit;
