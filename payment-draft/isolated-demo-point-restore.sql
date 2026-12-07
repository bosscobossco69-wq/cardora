-- Owner-only prototype. Inputs require independently verified refund ingestion.
begin;
create function txv_sandbox_business.restore_points_draft(p_order uuid,p_user uuid,p_refund text,p_cumulative bigint,p_cash_delta bigint)
returns boolean language plpgsql security invoker set search_path=pg_catalog as $fn$
declare d txv_sandbox_business.point_redemptions%rowtype; b txv_sandbox_business.point_checkout_bindings%rowtype; old txv_sandbox_business.point_refund_restorations%rowtype; prev bigint; delta bigint;
begin
 if p_refund is null or p_refund !~ '^re_[A-Za-z0-9]+$' or p_cumulative is null or p_cash_delta is null then raise exception 'INVALID_REFUND'; end if;
 perform 1 from txv_sandbox_business.users where id=p_user for update;
 if not found then raise exception 'USER_MISSING'; end if;
 perform 1 from txv_sandbox_business.orders where id=p_order and user_id=p_user for update;
 if not found then raise exception 'ORDER_NOT_ELIGIBLE'; end if;
 select * into strict d from txv_sandbox_business.point_redemptions where order_id=p_order for update;
 select * into strict b from txv_sandbox_business.point_checkout_bindings where order_id=p_order;
 if d.user_id is distinct from p_user or d.state<>'consumed' or d.discount_sen<>b.discount_sen then raise exception 'REDEMPTION_MISMATCH'; end if;
 select * into old from txv_sandbox_business.point_refund_restorations where refund_id=p_refund;
 if found then
 if old.order_id=p_order and old.cumulative_merchandise_sen=p_cumulative then return false; end if;
 raise exception 'REFUND_CONFLICT';
 end if;
 select coalesce(max(cumulative_merchandise_sen),0) into prev from txv_sandbox_business.point_refund_restorations where order_id=p_order;
 if p_cumulative<=prev or p_cumulative>b.merchandise_sen then raise exception 'REFUND_RANGE'; end if;
 delta:=b.discount_sen*p_cumulative/b.merchandise_sen-b.discount_sen*prev/b.merchandise_sen;
 if p_cash_delta<>p_cumulative-prev-delta then raise exception 'CASH_REFUND_MISMATCH'; end if;
 insert into txv_sandbox_business.point_refund_restorations(refund_id,order_id,cumulative_merchandise_sen,restored_sen) values(p_refund,p_order,p_cumulative,delta);
 return true;
end $fn$;
revoke all on function txv_sandbox_business.restore_points_draft(uuid,uuid,text,bigint,bigint) from public,anon,authenticated,service_role;
-- Owner-only sandbox balance integration; no runtime grants.
create or replace function txv_sandbox_business.point_balance_draft(p_user_id uuid)
returns table(net_earned_units numeric,reserved_units numeric,consumed_units numeric,available_sen numeric,deficit_units numeric)
language sql stable security invoker set search_path=pg_catalog as $fn$
 with e as (select referral_net_units as earned from txv_sandbox_business.reward_earned_totals(p_user_id)),
 d as (select coalesce(sum(point_units) filter(where state='reserved'),0) as reserved,
 coalesce(sum(point_units) filter(where state='consumed'),0) as consumed
 from txv_sandbox_business.point_redemptions where user_id=p_user_id),
 r as (select coalesce(sum(x.restored_units),0) as restored from txv_sandbox_business.point_refund_restorations x join txv_sandbox_business.point_redemptions p on p.order_id=x.order_id where p.user_id=p_user_id and p.state='consumed')
 select earned,reserved,consumed-restored,greatest(0,floor((earned-reserved-consumed+restored)/200)),greatest(0,reserved+consumed-earned-restored) from e cross join d cross join r;
$fn$;
revoke all on function txv_sandbox_business.point_balance_draft(uuid) from public,anon,authenticated,service_role;

create or replace function txv_sandbox_business.release_cancelled_points_draft(p_order uuid,p_user uuid)
returns boolean language plpgsql security invoker set search_path=pg_catalog as $fn$
declare o txv_sandbox_business.orders%rowtype;
d txv_sandbox_business.point_redemptions%rowtype;
begin
 perform 1 from txv_sandbox_business.users where id=p_user for update;
 if not found then raise exception 'USER_MISSING'; end if;
 select * into o from txv_sandbox_business.orders where id=p_order for update;
 if not found or o.user_id is distinct from p_user or o.status is distinct from 'sandbox_cancelled' then raise exception 'ORDER_NOT_CANCELLED'; end if;
 if exists(select 1 from txv_isolated_payments_private.sandbox_payment_receipts where order_id=p_order) or exists(select 1 from txv_isolated_payments_private.sandbox_checkout_bindings where order_id=p_order and status<>'cancelled') then raise exception 'PAYMENT_NOT_CANCELLED'; end if;
 if exists(select 1 from txv_sandbox_business.point_checkout_bindings where order_id=p_order) then raise exception 'DISCOUNT_CHECKOUT_CANCELLATION_UNVERIFIED'; end if;
 select * into d from txv_sandbox_business.point_redemptions where order_id=p_order for update;
 if not found then return false; end if;
 if d.user_id is distinct from p_user then raise exception 'REDEMPTION_OWNER_MISMATCH'; end if;
 if d.state='released' then return false; end if;
 if d.state<>'reserved' then raise exception 'REDEMPTION_NOT_RESERVED'; end if;
 update txv_sandbox_business.point_redemptions set state='released' where order_id=p_order;
 return true;
end $fn$;
revoke all on function txv_sandbox_business.release_cancelled_points_draft(uuid,uuid) from public,anon,authenticated,service_role;

commit;
