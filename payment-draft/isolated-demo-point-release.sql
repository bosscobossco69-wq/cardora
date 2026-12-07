-- Isolated draft: cancellation release only. Consumption remains disabled
-- until discounted payment receipts and seller funding are implemented.
begin;
create function txv_sandbox_business.release_cancelled_points_draft(p_order uuid,p_user uuid)
returns boolean language plpgsql security invoker set search_path=pg_catalog as $fn$
declare o txv_sandbox_business.orders%rowtype;
d txv_sandbox_business.point_redemptions%rowtype;
begin
 perform 1 from txv_sandbox_business.users where id=p_user for update;
 if not found then raise exception 'USER_MISSING'; end if;
 select * into o from txv_sandbox_business.orders where id=p_order for update;
 if not found or o.user_id is distinct from p_user or o.status is distinct from 'sandbox_cancelled' then raise exception 'ORDER_NOT_CANCELLED'; end if;
 if exists(select 1 from txv_isolated_payments_private.sandbox_payment_receipts where order_id=p_order) or exists(select 1 from txv_isolated_payments_private.sandbox_checkout_bindings where order_id=p_order and status<>'cancelled') then raise exception 'PAYMENT_NOT_CANCELLED'; end if;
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
