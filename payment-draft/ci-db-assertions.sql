\set ON_ERROR_STOP on
insert into public.orders values ('00000000-0000-4000-8000-000000000001'),('00000000-0000-4000-8000-000000000002');
set role service_role;
insert into txv_payments_private.sandbox_checkout_bindings(order_id,stripe_account_id,stripe_session_id,item_sen,shipping_sen,agent_eligible) values
('00000000-0000-4000-8000-000000000001','acct_Test','cs_test_One',10000,800,true),
('00000000-0000-4000-8000-000000000002','acct_Test','cs_test_Two',10000,0,false);
do $$
begin
 if public.txv_sandbox_payment_record('00000000-0000-4000-8000-000000000001','acct_Test','cs_test_One','pi_One','evt_One',10800)<>'recorded' then raise exception 'record failed'; end if;
 if public.txv_sandbox_payment_record('00000000-0000-4000-8000-000000000001','acct_Test','cs_test_One','pi_One','evt_Two',10800)<>'already_paid' then raise exception 'replay failed'; end if;
 begin
 perform public.txv_sandbox_payment_record('00000000-0000-4000-8000-000000000002','acct_Test','cs_test_Two','pi_Two','evt_Three',9999);
 raise exception 'unexpected acceptance';
 exception when raise_exception then if sqlerrm<>'CHECKOUT_MISMATCH' then raise; end if;
 end;
 if (select count(*) from txv_payments_private.sandbox_payment_receipts)<>1 then raise exception 'duplicate receipt'; end if;
 if not exists(select 1 from txv_payments_private.sandbox_payment_receipts where platform_fee_sen=500 and agent_fee_sen=125 and platform_net_sen=375) then raise exception 'fee mismatch'; end if;
 if not exists(select 1 from txv_payments_private.sandbox_checkout_bindings where stripe_session_id='cs_test_Two' and status='pending') then raise exception 'failed payment changed status'; end if;
end $$;
reset role;
do $$
begin
 if has_function_privilege('anon','public.txv_sandbox_payment_record(uuid,text,text,text,text,bigint)','EXECUTE') or has_function_privilege('authenticated','public.txv_sandbox_payment_record(uuid,text,text,text,text,bigint)','EXECUTE') then raise exception 'public payment access'; end if;
 if has_table_privilege('authenticated','txv_payments_private.sandbox_payment_receipts','INSERT') then raise exception 'public receipt write'; end if;
 if has_function_privilege('service_role','txv_payments_private.record_sandbox_refund(uuid,text,text,text,text,bigint,bigint)','EXECUTE') then raise exception 'refund prematurely enabled'; end if;
end $$;

insert into public.orders values ('00000000-0000-4000-8000-000000000003');
set role service_role;
do $$
begin
 if public.txv_sandbox_checkout_bind('00000000-0000-4000-8000-000000000003','acct_Test','cs_test_Three',10000,0,false)<>'bound' then raise exception 'bind failed'; end if;
 if public.txv_sandbox_checkout_bind('00000000-0000-4000-8000-000000000003','acct_Test','cs_test_Three',10000,0,false)<>'already_bound' then raise exception 'replay failed'; end if;
 begin
 perform public.txv_sandbox_checkout_bind('00000000-0000-4000-8000-000000000003','acct_Test','cs_test_Three',9999,0,false);
 raise exception 'unexpected acceptance';
 exception when raise_exception then if sqlerrm<>'BINDING_CONFLICT' then raise; end if;
 end;
end $$;
reset role;
do $$ begin
 if has_function_privilege('anon','public.txv_sandbox_checkout_bind(uuid,text,text,bigint,bigint,boolean)','EXECUTE') or has_function_privilege('authenticated','public.txv_sandbox_checkout_bind(uuid,text,text,bigint,bigint,boolean)','EXECUTE') then raise exception 'public binding access'; end if;
end $$;
