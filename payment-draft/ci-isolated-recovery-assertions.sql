-- CI database only. All fixtures rolled back.
begin;
do $$
declare buyer uuid:=gen_random_uuid(); seller uuid:=gen_random_uuid(); authid uuid:=gen_random_uuid();
 seller_auth uuid:=gen_random_uuid(); sp uuid:=gen_random_uuid(); listing uuid:=gen_random_uuid(); a uuid:=gen_random_uuid(); b uuid:=gen_random_uuid(); c uuid:=gen_random_uuid(); cutoff timestamptz:=now()-interval '2 hours';
begin
 insert into auth.users(id) values(authid),(seller_auth);
 insert into txv_sandbox_business.users(id,auth_user_id,status,role) values(buyer,authid,'active','user'),(seller,seller_auth,'active','user');
 insert into txv_sandbox_business.seller_profiles values(sp,seller,'approved','verified');
 insert into txv_sandbox_business.listings values(listing,'active','MYR',10,100);
 insert into txv_sandbox_business.listing_details values(listing,sp,5);
 if not txv_sandbox_business.submit_partner_application_draft(seller,'seller') then raise exception 'FIXTURE_APPLICATION_FAILED'; end if;
 if not txv_sandbox_business.decide_partner_application_draft(seller,'seller','approved','ci_recovery') then raise exception 'FIXTURE_APPROVAL_FAILED'; end if;
 perform public.txv_isolated_sandbox_create_order(a,authid,listing,1);
 perform public.txv_isolated_sandbox_create_order(b,authid,listing,1);
 perform public.txv_isolated_sandbox_create_order(c,authid,listing,1);
 begin
 perform public.txv_isolated_sandbox_create_order(gen_random_uuid(),authid,listing,1);
 raise exception 'EXPECTED_LIMIT';
 exception when raise_exception then if sqlerrm<>'PENDING_ORDER_LIMIT' then raise; end if; end;
 update txv_isolated_payments_private.sandbox_inventory_reservations set created_at=now()-interval '1 hour' where order_id in(a,b,c);
 insert into txv_isolated_payments_private.checkout_attempts(order_id,account_id,item_sen,shipping_sen) values(b,'acct_Test',10000,500);
 if txv_isolated_payments_private.release_unattempted(a,cutoff)<>'released' then raise exception 'RELEASE_FAILED'; end if;
 if txv_isolated_payments_private.release_unattempted(a,cutoff)<>'already_released' then raise exception 'REPLAY_FAILED'; end if;
 begin
 perform txv_isolated_payments_private.release_unattempted(b,cutoff);
 raise exception 'EXPECTED_ATTEMPT_BLOCK';
 exception when raise_exception then if sqlerrm<>'PAYMENT_RECONCILIATION_REQUIRED' then raise; end if; end;
 begin
 perform txv_isolated_payments_private.release_unattempted(c,now()-interval '45 minutes');
 raise exception 'EXPECTED_HISTORY_BLOCK';
 exception when raise_exception then if sqlerrm<>'RESERVATION_NOT_ELIGIBLE' then raise; end if; end;
 if (select inventory from txv_sandbox_business.listings where id=listing)<>8 then raise exception 'INVENTORY_MISMATCH'; end if;
 if (select status from txv_sandbox_business.orders where id=a)<>'sandbox_cancelled' then raise exception 'STATUS_MISMATCH'; end if;
 if has_function_privilege('service_role','txv_isolated_payments_private.release_unattempted(uuid,timestamptz)','EXECUTE') then raise exception 'RECOVERY_EXPOSED'; end if;
end $$;
rollback;
