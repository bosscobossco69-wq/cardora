\set ON_ERROR_STOP on
insert into txv_payments_private.stripe_seller_accounts(seller_profile_id,stripe_account_id,country) values('30000000-0000-4000-8000-000000000001','acct_Mapped','MY');
update public.listings set inventory=1 where id='40000000-0000-4000-8000-000000000001';
insert into public.orders(id,user_id,status,total,currency) values
('50000000-0000-4000-8000-000000000006','10000000-0000-4000-8000-000000000001','sandbox_reserved',108,'MYR');
insert into public.order_items(order_id,listing_id,quantity,unit_price) values('50000000-0000-4000-8000-000000000006','40000000-0000-4000-8000-000000000001',1,100);
set role service_role;
do $$
declare oid uuid:='50000000-0000-4000-8000-000000000006'; t record;
begin
 begin
 perform public.txv_sandbox_checkout_bind(oid,'acct_Mapped','cs_test_Hardened',10000,800,false);
 raise exception 'unexpected acceptance';
 exception when raise_exception then if sqlerrm<>'RESERVATION_REQUIRED' then raise; end if;
 end;
 perform public.txv_sandbox_reserve_inventory(oid,'20000000-0000-4000-8000-000000000001','40000000-0000-4000-8000-000000000001',1);
 for t in select * from (values ('acct_Mapped',9999::bigint,800::bigint,false,'RESERVATION_MISMATCH'),('acct_Mapped',10000,801,false,'RESERVATION_MISMATCH'),('acct_Wrong',10000,800,false,'SELLER_ACCOUNT_MISMATCH'),('acct_Mapped',10000,800,true,'AGENT_ATTRIBUTION_UNVERIFIED')) as v(account,item,shipping,agent,err) loop
 begin
 perform public.txv_sandbox_checkout_bind(oid,t.account,'cs_test_Hardened',t.item,t.shipping,t.agent);
 raise exception 'unexpected acceptance';
 exception when raise_exception then if sqlerrm<>t.err then raise; end if;
 end;
 end loop;
 if public.txv_sandbox_checkout_bind(oid,'acct_Mapped','cs_test_Hardened',10000,800,false)<>'bound' then raise exception 'bind failed'; end if;
 if public.txv_sandbox_checkout_bind(oid,'acct_Mapped','cs_test_Hardened',10000,800,false)<>'already_bound' then raise exception 'replay failed'; end if;
end $$;
reset role;
