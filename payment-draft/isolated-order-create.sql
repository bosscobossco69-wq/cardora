-- Sandbox only; caller must verify confirmed nonanonymous auth session.
begin;
grant insert on txv_sandbox_business.orders,txv_sandbox_business.order_items to service_role;
create function public.txv_isolated_sandbox_create_order(p_order uuid,p_auth_user uuid,p_listing uuid,p_quantity integer)
returns jsonb language plpgsql security invoker set search_path='' as $$
declare b txv_sandbox_business.users%rowtype;
 l txv_sandbox_business.listings%rowtype;
 d txv_sandbox_business.listing_details%rowtype;
 o txv_sandbox_business.orders%rowtype;
 total numeric;
begin
 if p_order is null or p_auth_user is null or p_listing is null or p_quantity is null or p_quantity<1 then raise exception 'INVALID_ORDER'; end if;
 select * into strict b from txv_sandbox_business.users where auth_user_id=p_auth_user for share;
 if b.status<>'active' or b.role<>'user' then raise exception 'BUYER_NOT_ELIGIBLE'; end if;
 -- Serialize creation for the same request ID before locking inventory.
 perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtextextended(p_order::text,0));
 select * into o from txv_sandbox_business.orders where id=p_order for update;
 if found then
  if o.user_id<>b.id then raise exception 'ORDER_NOT_ELIGIBLE'; end if;
  return public.txv_isolated_sandbox_reserve_inventory(p_order,p_auth_user,p_listing,p_quantity);
 end if;
 select * into strict l from txv_sandbox_business.listings where id=p_listing for update;
 select * into strict d from txv_sandbox_business.listing_details where listing_id=p_listing for share;
 if l.status<>'active' or l.currency<>'MYR' or l.inventory<p_quantity then raise exception 'LISTING_NOT_AVAILABLE'; end if;
 total:=l.price*p_quantity+d.shipping_fee;
 if total<=0 or total*100>99999999 then raise exception 'INVALID_PRICE'; end if;
 insert into txv_sandbox_business.orders(id,user_id,status,total,currency) values(p_order,b.id,'sandbox_reserved',total,'MYR');
 insert into txv_sandbox_business.order_items(order_id,listing_id,quantity,unit_price) values(p_order,p_listing,p_quantity,l.price);
 -- Existing reservation validates seller eligibility, self purchase, price and stock.
 -- Any failure rolls back both inserts and the stock update.
 return public.txv_isolated_sandbox_reserve_inventory(p_order,p_auth_user,p_listing,p_quantity);
end $$;
revoke all on function public.txv_isolated_sandbox_create_order(uuid,uuid,uuid,integer) from public,anon,authenticated;
grant execute on function public.txv_isolated_sandbox_create_order(uuid,uuid,uuid,integer) to service_role;
commit;
