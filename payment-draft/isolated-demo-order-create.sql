-- Sandbox draft. Trusted service only; caller must verify Auth token.
-- One listing per order. Request UUID is an idempotency key scoped to buyer.
create function public.txv_isolated_sandbox_create_order(p_order uuid,p_auth_user uuid,p_listing uuid,p_quantity integer)
returns jsonb language plpgsql security invoker set search_path='' as $txv$
declare b txv_sandbox_business.users%rowtype; l txv_sandbox_business.listings%rowtype;
 d txv_sandbox_business.listing_details%rowtype; o txv_sandbox_business.orders%rowtype;
begin
 if p_order is null or p_auth_user is null or p_listing is null or p_quantity is null or p_quantity<1 then raise exception 'INVALID_ORDER'; end if;
 select * into strict b from txv_sandbox_business.users where auth_user_id=p_auth_user for update;
 if b.status<>'active' or b.role<>'user' then raise exception 'BUYER_NOT_ELIGIBLE'; end if;
 select * into o from txv_sandbox_business.orders where id=p_order;
 if found then
  if o.user_id<>b.id then raise exception 'ORDER_NOT_ELIGIBLE'; end if;
  return public.txv_isolated_sandbox_reserve_inventory(p_order,p_auth_user,p_listing,p_quantity);
 end if;
 select * into strict l from txv_sandbox_business.listings where id=p_listing for update;
 select * into strict d from txv_sandbox_business.listing_details where listing_id=p_listing for share;
 if l.status<>'active' or l.inventory<p_quantity or l.currency<>'MYR' or l.price*p_quantity+d.shipping_fee>999999.99 then raise exception 'LISTING_NOT_AVAILABLE'; end if;
 insert into txv_sandbox_business.orders(id,user_id,status,total,currency) values(p_order,b.id,'sandbox_reserved',l.price*p_quantity+d.shipping_fee,'MYR');
 insert into txv_sandbox_business.order_items(order_id,listing_id,quantity,unit_price) values(p_order,p_listing,p_quantity,l.price);
 return public.txv_isolated_sandbox_reserve_inventory(p_order,p_auth_user,p_listing,p_quantity);
end $txv$;
revoke all on function public.txv_isolated_sandbox_create_order(uuid,uuid,uuid,integer) from public,anon,authenticated,service_role;
-- Deliberately disabled until trusted server identity entry and tests are ready.
