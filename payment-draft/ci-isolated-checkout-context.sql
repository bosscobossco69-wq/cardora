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
rollback;
