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
select public.txv_isolated_sandbox_checkout_bind('f3400000-0000-4000-8000-000000000001','acct_ContextTest','cs_test_SyncTest',10000,750,false);
do $check$
declare oid uuid := 'f3400000-0000-4000-8000-000000000001'; result text;
begin
 begin
  perform txv_isolated_payments_private.sync_verified_payment_draft(oid,'acct_ContextTest','cs_test_SyncTest','pi_SyncTest','evt_BadAmount',10749);
  raise exception 'BAD_AMOUNT_ACCEPTED';
 exception when raise_exception then
  if sqlerrm <> 'ORDER_PAYMENT_MISMATCH' then raise; end if;
 end;
 if exists(select 1 from txv_isolated_payments_private.sandbox_payment_receipts where order_id=oid) then raise exception 'BAD_AMOUNT_WRITTEN'; end if;
 result:=txv_isolated_payments_private.sync_verified_payment_draft(oid,'acct_ContextTest','cs_test_SyncTest','pi_SyncTest','evt_SyncOne',10750);
 if result is distinct from 'recorded' then raise exception 'FIRST_PAYMENT_FAILED'; end if;
 result:=txv_isolated_payments_private.sync_verified_payment_draft(oid,'acct_ContextTest','cs_test_SyncTest','pi_SyncTest','evt_SyncOne',10750);
 if result is distinct from 'already_paid' then raise exception 'REPLAY_FAILED'; end if;
 result:=txv_isolated_payments_private.sync_verified_payment_draft(oid,'acct_ContextTest','cs_test_SyncTest','pi_SyncTest','evt_SyncTwo',10750);
 if result is distinct from 'already_paid' then raise exception 'SECOND_EVENT_FAILED'; end if;
 if (select status from txv_sandbox_business.orders where id=oid) is distinct from 'sandbox_paid' then raise exception 'ORDER_NOT_PAID'; end if;
 if (select count(*) from txv_isolated_payments_private.sandbox_payment_receipts where order_id=oid)<>1 or (select count(*) from txv_isolated_payments_private.processed_payment_events where order_id=oid)<>2 then raise exception 'DEDUP_FAILED'; end if;
 if has_function_privilege('service_role','txv_isolated_payments_private.sync_verified_payment_draft(uuid,text,text,text,text,bigint)','EXECUTE') then raise exception 'PREMATURE_GRANT'; end if;
end $check$;
rollback;
