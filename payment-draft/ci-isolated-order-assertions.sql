-- Disposable CI only. Roll back all fixtures and temporary execution grants.
begin;
insert into auth.users(id) values ('10000000-0000-4000-8000-000000000001'),('10000000-0000-4000-8000-000000000002');
insert into txv_sandbox_business.users(id,auth_user_id,status,role) values
('20000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001','active','user'),
('20000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000002','active','user');
insert into txv_sandbox_business.seller_profiles(id,user_id,status,verification_status) values ('30000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000002','approved','verified');
insert into txv_sandbox_business.listings(id,status,currency,inventory,price) values ('40000000-0000-4000-8000-000000000001','active','MYR',2,100);
insert into txv_sandbox_business.listing_details values ('40000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001',5);
do $check$
begin
 if has_function_privilege('anon','public.txv_isolated_sandbox_create_order(uuid,uuid,uuid,integer)','EXECUTE') or has_function_privilege('authenticated','public.txv_isolated_sandbox_create_order(uuid,uuid,uuid,integer)','EXECUTE') or has_function_privilege('service_role','public.txv_isolated_sandbox_create_order(uuid,uuid,uuid,integer)','EXECUTE') then raise exception 'ORDER_RPC_ACCESS_LEAK'; end if;
end $check$;
grant insert on txv_sandbox_business.orders,txv_sandbox_business.order_items to service_role;
grant execute on function public.txv_isolated_sandbox_create_order(uuid,uuid,uuid,integer) to service_role;
set local role service_role;
select public.txv_isolated_sandbox_create_order('50000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000001',1);
select public.txv_isolated_sandbox_create_order('50000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000001',1);
do $check$
begin
 if (select inventory from txv_sandbox_business.listings where id='40000000-0000-4000-8000-000000000001')<>1 then raise exception 'INVENTORY_MISMATCH'; end if;
 if (select total from txv_sandbox_business.orders where id='50000000-0000-4000-8000-000000000001') is distinct from 105::numeric then raise exception 'TOTAL_MISMATCH'; end if;
 begin
 perform public.txv_isolated_sandbox_create_order('50000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000002','40000000-0000-4000-8000-000000000001',1);
 raise exception 'CROSS_BUYER_NOT_BLOCKED';
 exception when raise_exception then if sqlerrm<>'ORDER_NOT_ELIGIBLE' then raise; end if;
 end;
 begin
 perform public.txv_isolated_sandbox_create_order('50000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000002','40000000-0000-4000-8000-000000000001',1);
 raise exception 'SELF_BUY_NOT_BLOCKED';
 exception when raise_exception then if sqlerrm<>'SELF_PURCHASE_BLOCKED' then raise; end if;
 end;
 if exists(select 1 from txv_sandbox_business.orders where id='50000000-0000-4000-8000-000000000002') then raise exception 'FAILED_ORDER_RETAINED'; end if;
end $check$;
rollback;
