-- Owner-only recovery draft. Enable only after all checkout entry points use begin_attempt.
-- Older reservations are excluded: missing attempt records alone cannot prove safety.
begin;
create function txv_isolated_payments_private.release_unattempted(p_order uuid,p_guard_started_at timestamptz)
returns text language plpgsql security invoker set search_path='' as $$
declare r txv_isolated_payments_private.sandbox_inventory_reservations%rowtype;
 o txv_sandbox_business.orders%rowtype;
begin
 if p_guard_started_at is null or p_guard_started_at>now() then raise exception 'INVALID_GUARD_CUTOFF'; end if;
 select * into strict o from txv_sandbox_business.orders where id=p_order for update;
 select * into strict r from txv_isolated_payments_private.sandbox_inventory_reservations where order_id=p_order;
 if r.created_at<p_guard_started_at or r.created_at>now()-interval '30 minutes' then raise exception 'RESERVATION_NOT_ELIGIBLE'; end if;
 if exists(select 1 from txv_isolated_payments_private.checkout_attempts where order_id=p_order)
 or exists(select 1 from txv_isolated_payments_private.sandbox_checkout_bindings where order_id=p_order)
 or exists(select 1 from txv_isolated_payments_private.sandbox_payment_receipts where order_id=p_order) then raise exception 'PAYMENT_RECONCILIATION_REQUIRED'; end if;
 if exists(select 1 from txv_isolated_payments_private.sandbox_inventory_releases where order_id=p_order) then return 'already_released'; end if;
 if o.status<>'sandbox_reserved' then raise exception 'ORDER_NOT_RESERVED'; end if;
 update txv_sandbox_business.listings set inventory=inventory+r.quantity where id=r.listing_id;
 if not found then raise exception 'LISTING_NOT_FOUND'; end if;
 insert into txv_isolated_payments_private.sandbox_inventory_releases(order_id) values(p_order);
 update txv_sandbox_business.orders set status='sandbox_cancelled' where id=p_order;
 return 'released';
end $$;
revoke all on function txv_isolated_payments_private.release_unattempted(uuid,timestamptz) from public,anon,authenticated,service_role;
commit;
