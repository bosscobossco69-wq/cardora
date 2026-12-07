-- Owner-only isolated reservation prototype; never changes Stripe charge amounts.
-- All reward and redemption mutations must share the same beneficiary lock
-- before runtime grants are considered.
begin;
create function txv_sandbox_business.reserve_points_draft(p_order uuid,p_user uuid,p_discount_sen bigint)
returns boolean language plpgsql security invoker set search_path=pg_catalog as $fn$
declare o txv_sandbox_business.orders%rowtype;
d txv_sandbox_business.point_redemptions%rowtype;
available numeric; merchandise numeric;
begin
 if p_discount_sen is null or p_discount_sen not between 1 and 99999999 then raise exception 'INVALID_DISCOUNT'; end if;
 perform 1 from txv_sandbox_business.users where id=p_user and status='active' for update;
 if not found then raise exception 'USER_NOT_ELIGIBLE'; end if;
 select * into o from txv_sandbox_business.orders where id=p_order for update;
 if not found or o.user_id<>p_user or o.status<>'sandbox_reserved' then raise exception 'ORDER_NOT_ELIGIBLE'; end if;
 select * into d from txv_sandbox_business.point_redemptions where order_id=p_order;
 if found then
 if d.user_id=p_user and d.discount_sen=p_discount_sen and d.state='reserved' then return false; end if;
 raise exception 'REDEMPTION_CONFLICT';
 end if;
 select sum(quantity*unit_price*100) into merchandise from txv_sandbox_business.order_items where order_id=p_order;
 if merchandise is null or p_discount_sen>=merchandise then raise exception 'DISCOUNT_LIMIT'; end if;
 select available_sen into available from txv_sandbox_business.point_balance_draft(p_user);
 if available is null or available<p_discount_sen then raise exception 'INSUFFICIENT_POINTS'; end if;
 insert into txv_sandbox_business.point_redemptions(order_id,user_id,discount_sen,state) values(p_order,p_user,p_discount_sen,'reserved');
 return true;
end $fn$;
revoke all on function txv_sandbox_business.reserve_points_draft(uuid,uuid,bigint) from public,anon,authenticated,service_role;
commit;
