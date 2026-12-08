begin;
insert into auth.users(id) values
 ('f3000000-0000-4000-8000-000000000001'),
 ('f3000000-0000-4000-8000-000000000002');
insert into txv_sandbox_business.users(id,auth_user_id,status,role) values
 ('f3100000-0000-4000-8000-000000000001','f3000000-0000-4000-8000-000000000001','active','user'),
 ('f3100000-0000-4000-8000-000000000002','f3000000-0000-4000-8000-000000000002','active','user');
insert into txv_sandbox_business.seller_profiles values ('f3200000-0000-4000-8000-000000000001','f3100000-0000-4000-8000-000000000002','approved','verified');
insert into txv_sandbox_business.listings values ('f3300000-0000-4000-8000-000000000001','active','MYR',1,100);
insert into txv_sandbox_business.listing_details values ('f3300000-0000-4000-8000-000000000001','f3200000-0000-4000-8000-000000000001',7.50);
insert into txv_isolated_payments_private.stripe_seller_accounts(seller_profile_id,stripe_account_id,country)
 values ('f3200000-0000-4000-8000-000000000001','acct_ContextTest','MY');
select txv_sandbox_business.submit_partner_application_draft('f3100000-0000-4000-8000-000000000002','seller');
select txv_sandbox_business.decide_partner_application_draft('f3100000-0000-4000-8000-000000000002','seller','approved','ci_checkout');
select public.txv_isolated_sandbox_create_order('f3400000-0000-4000-8000-000000000001','f3000000-0000-4000-8000-000000000001','f3300000-0000-4000-8000-000000000001',1);
do $check$
begin
 if has_function_privilege('anon','public.txv_isolated_checkout_context(uuid,uuid)','EXECUTE')
 or has_function_privilege('authenticated','public.txv_isolated_checkout_context(uuid,uuid)','EXECUTE') then
  raise exception 'Checkout context accessible from client';
 end if;
 if has_function_privilege('anon','public.txv_isolated_sandbox_begin_attempt(uuid,uuid,text,bigint,bigint)','EXECUTE')
 or has_function_privilege('authenticated','public.txv_isolated_sandbox_begin_attempt(uuid,uuid,text,bigint,bigint)','EXECUTE') then
  raise exception 'Checkout attempt accessible from client';
 end if;
end $check$;
set local role service_role;
do $check$
declare ctx jsonb;
begin
 select public.txv_isolated_checkout_context('f3400000-0000-4000-8000-000000000001','f3000000-0000-4000-8000-000000000001') into ctx;
 if ctx is distinct from '{"accountId":"acct_ContextTest","itemSen":10000,"shippingSen":750,"userStatus":"active","sellerStatus":"approved","verificationStatus":"verified","country":"MY"}'::jsonb then
  raise exception 'Incorrect checkout context: %',ctx;
 end if;
 if public.txv_isolated_checkout_context('f3400000-0000-4000-8000-000000000001','f3000000-0000-4000-8000-000000000002') is not null then
  raise exception 'Order context leaks to another member';
 end if;
end $check$;
do $check$
declare
 order_id_to_test constant uuid := 'f3400000-0000-4000-8000-000000000001';
 buyer_auth_id constant uuid := 'f3000000-0000-4000-8000-000000000001';
 seller_auth_id constant uuid := 'f3000000-0000-4000-8000-000000000002';
begin
 begin
  perform public.txv_isolated_sandbox_begin_attempt(order_id_to_test,seller_auth_id,'acct_ContextTest',10000,750);
  raise exception 'Checkout attempt accepted a different member';
 exception when raise_exception then
  if sqlerrm <> 'ORDER_NOT_ELIGIBLE' then raise; end if;
 end;
 begin
  perform public.txv_isolated_sandbox_begin_attempt(order_id_to_test,buyer_auth_id,'acct_ContextTest',10001,750);
  raise exception 'Checkout attempt accepted a different amount';
 exception when raise_exception then
  if sqlerrm <> 'RESERVATION_MISMATCH' then raise; end if;
 end;
 if exists (select 1 from txv_isolated_payments_private.checkout_attempts where order_id=order_id_to_test) then
  raise exception 'Rejected request persisted a checkout attempt';
 end if;
 if public.txv_isolated_sandbox_begin_attempt(order_id_to_test,buyer_auth_id,'acct_ContextTest',10000,750) is distinct from 'eligible' then
  raise exception 'Valid checkout attempt was rejected';
 end if;
 if public.txv_isolated_sandbox_begin_attempt(order_id_to_test,buyer_auth_id,'acct_ContextTest',10000,750) is distinct from 'eligible' then
  raise exception 'Valid checkout retry was rejected';
 end if;
 if (select count(*) from txv_isolated_payments_private.checkout_attempts where order_id=order_id_to_test) <> 1 then
  raise exception 'Checkout attempt was not recorded once across retries';
 end if;
end $check$;
reset role;
update txv_isolated_payments_private.checkout_attempts
set created_at=now()-interval '13 hours'
where order_id='f3400000-0000-4000-8000-000000000001';
set local role service_role;
do $check$
begin
 begin
  perform public.txv_isolated_sandbox_begin_attempt('f3400000-0000-4000-8000-000000000001','f3000000-0000-4000-8000-000000000001','acct_ContextTest',10000,750);
  raise exception 'Stale checkout attempt was allowed to retry';
 exception when raise_exception then
  if sqlerrm <> 'ATTEMPT_RECONCILIATION_REQUIRED' then raise; end if;
 end;
end $check$;
rollback;
