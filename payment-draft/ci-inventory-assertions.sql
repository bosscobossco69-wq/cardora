\set ON_ERROR_STOP on
insert into public.users(id,auth_user_id,status,role) values
('10000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','active','user'),
('10000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000002','active','user'),
('10000000-0000-4000-8000-000000000003','20000000-0000-4000-8000-000000000003','active','user');
insert into public.seller_profiles(id,user_id,status,verification_status) values ('30000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000002','approved','verified');
insert into public.listings values ('40000000-0000-4000-8000-000000000001','active','MYR',1,100);
insert into public.listing_details values ('40000000-0000-4000-8000-000000000001','30000000-0000-4000-8000-000000000001',8);
insert into public.orders(id,user_id,status,total,currency) values
('50000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000001','sandbox_reserved',108,'MYR'),
('50000000-0000-4000-8000-000000000002','10000000-0000-4000-8000-000000000003','sandbox_reserved',108,'MYR'),
('50000000-0000-4000-8000-000000000003','10000000-0000-4000-8000-000000000002','sandbox_reserved',108,'MYR');
insert into public.order_items(order_id,listing_id,quantity,unit_price) select id,'40000000-0000-4000-8000-000000000001',1,100 from public.orders where id::text like '50000000-%';
set role service_role;
do $$
declare r jsonb;
begin
 r:=public.txv_sandbox_reserve_inventory('50000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000001',1);
 if (r->>'item_sen')::bigint<>10000 or (r->>'shipping_sen')::bigint<>800 then raise exception 'bad quote'; end if;
 perform public.txv_sandbox_reserve_inventory('50000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000001',1);
 if (select inventory from public.listings where id='40000000-0000-4000-8000-000000000001')<>0 then raise exception 'bad inventory'; end if;
 begin
 perform public.txv_sandbox_reserve_inventory('50000000-0000-4000-8000-000000000002','20000000-0000-4000-8000-000000000003','40000000-0000-4000-8000-000000000001',1);
 raise exception 'unexpected acceptance';
 exception when raise_exception then if sqlerrm<>'LISTING_NOT_AVAILABLE' then raise; end if;
 end;
 begin
 perform public.txv_sandbox_reserve_inventory('50000000-0000-4000-8000-000000000001','20000000-0000-4000-8000-000000000003','40000000-0000-4000-8000-000000000001',1);
 raise exception 'unexpected acceptance';
 exception when raise_exception then if sqlerrm<>'ORDER_NOT_ELIGIBLE' then raise; end if;
 end;
 begin
 perform public.txv_sandbox_reserve_inventory('50000000-0000-4000-8000-000000000003','20000000-0000-4000-8000-000000000002','40000000-0000-4000-8000-000000000001',1);
 raise exception 'unexpected acceptance';
 exception when raise_exception then if sqlerrm<>'SELF_PURCHASE_BLOCKED' then raise; end if;
 end;
 if (select count(*) from txv_payments_private.sandbox_inventory_reservations)<>1 then raise exception 'duplicate reservation'; end if;
end $$;
reset role;
do $$ begin
 if has_function_privilege('anon','public.txv_sandbox_reserve_inventory(uuid,uuid,uuid,integer)','EXECUTE') or has_function_privilege('authenticated','public.txv_sandbox_reserve_inventory(uuid,uuid,uuid,integer)','EXECUTE') then raise exception 'public inventory access'; end if;
end $$;
