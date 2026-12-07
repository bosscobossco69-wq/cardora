\set ON_ERROR_STOP on
-- Owner-only tests intentionally do not enable the service RPC.
insert into txv_payments_private.sandbox_checkout_bindings(order_id,stripe_account_id,stripe_session_id,item_sen,shipping_sen,agent_eligible)
values ('50000000-0000-4000-8000-000000000001','acct_Test','cs_test_Release',10000,800,false);
do $$
declare before_qty integer;
begin
 select inventory into before_qty from public.listings where id='40000000-0000-4000-8000-000000000001';
 begin
 perform txv_payments_private.release_sandbox_inventory('50000000-0000-4000-8000-000000000001','acct_Wrong','cs_test_Release');
 raise exception 'unexpected acceptance';
 exception when raise_exception then if sqlerrm<>'CHECKOUT_MISMATCH' then raise; end if;
 end;
 if txv_payments_private.release_sandbox_inventory('50000000-0000-4000-8000-000000000001','acct_Test','cs_test_Release')<>'released' then raise exception 'release failed'; end if;
 if txv_payments_private.release_sandbox_inventory('50000000-0000-4000-8000-000000000001','acct_Test','cs_test_Release')<>'already_released' then raise exception 'replay failed'; end if;
 if (select inventory from public.listings where id='40000000-0000-4000-8000-000000000001')<>before_qty+1 then raise exception 'inventory release mismatch'; end if;
 if (select status from public.orders where id='50000000-0000-4000-8000-000000000001')<>'sandbox_cancelled' then raise exception 'order not cancelled'; end if;
 begin
 perform txv_payments_private.record_sandbox_payment('50000000-0000-4000-8000-000000000001','acct_Test','cs_test_Release','pi_Late','evt_Late',10800);
 raise exception 'unexpected acceptance';
 exception when raise_exception then if sqlerrm<>'ORDER_NOT_PENDING' then raise; end if;
 end;
end $$;
do $$
declare oid uuid; qty integer;
begin
 select order_id into strict oid from txv_payments_private.sandbox_inventory_reservations where order_id in ('50000000-0000-4000-8000-000000000004','50000000-0000-4000-8000-000000000005');
 insert into txv_payments_private.sandbox_checkout_bindings(order_id,stripe_account_id,stripe_session_id,item_sen,shipping_sen,agent_eligible) values(oid,'acct_Test','cs_test_PaidRelease',10000,800,false);
 perform txv_payments_private.record_sandbox_payment(oid,'acct_Test','cs_test_PaidRelease','pi_PaidRelease','evt_PaidRelease',10800);
 select inventory into qty from public.listings where id='40000000-0000-4000-8000-000000000001';
 begin
 perform txv_payments_private.release_sandbox_inventory(oid,'acct_Test','cs_test_PaidRelease');
 raise exception 'unexpected acceptance';
 exception when raise_exception then if sqlerrm<>'PAID_ORDER' then raise; end if;
 end;
 if (select inventory from public.listings where id='40000000-0000-4000-8000-000000000001')<>qty then raise exception 'paid inventory changed'; end if;
 if has_function_privilege('service_role','txv_payments_private.release_sandbox_inventory(uuid,text,text)','EXECUTE') or has_function_privilege('authenticated','txv_payments_private.release_sandbox_inventory(uuid,text,text)','EXECUTE') or has_function_privilege('anon','txv_payments_private.release_sandbox_inventory(uuid,text,text)','EXECUTE') then raise exception 'release prematurely enabled'; end if;
end $$;
