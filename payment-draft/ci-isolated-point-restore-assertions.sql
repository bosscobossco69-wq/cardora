begin;
insert into auth.users(id) values ('10000000-0000-4000-8000-000000000021'),('10000000-0000-4000-8000-000000000022');
insert into txv_sandbox_business.users(id,auth_user_id,status,role) values ('20000000-0000-4000-8000-000000000021','10000000-0000-4000-8000-000000000021','active','user'),('20000000-0000-4000-8000-000000000022','10000000-0000-4000-8000-000000000022','active','user');
insert into txv_sandbox_business.orders(id,user_id,status,total,currency) values ('50000000-0000-4000-8000-000000000021','20000000-0000-4000-8000-000000000021','completed',100,'MYR');
insert into txv_sandbox_business.reward_order_eligibility(order_id,agent_user_id,referrer_user_id,merchandise_sen,verified_payment_id,completed_at,eligible_after) values ('50000000-0000-4000-8000-000000000021','20000000-0000-4000-8000-000000000022','20000000-0000-4000-8000-000000000022',10000,'ci_payment_21',now()-interval '2 days',now()-interval '1 day');
do $test$
declare oid uuid:='50000000-0000-4000-8000-000000000021'; r text;
begin
 foreach r in array array['anon','authenticated','service_role'] loop
 if has_function_privilege(r,'txv_sandbox_business.issue_mature_reward(uuid)','EXECUTE') then raise exception 'ISSUE_ACCESS_LEAK'; end if;
 end loop;
 if txv_sandbox_business.issue_mature_reward(oid) then raise exception 'PENDING_AWARD'; end if;
 update txv_sandbox_business.reward_order_eligibility set refund_pending=false,dispute_pending=false,eligible_after=now()+interval '1 day' where order_id=oid;
 if txv_sandbox_business.issue_mature_reward(oid) then raise exception 'EARLY_AWARD'; end if;
 update txv_sandbox_business.reward_order_eligibility set eligible_after=now()-interval '1 day',refunded_merchandise_sen=1 where order_id=oid;
 if txv_sandbox_business.issue_mature_reward(oid) then raise exception 'REFUNDED_AWARD'; end if;
 update txv_sandbox_business.reward_order_eligibility set refunded_merchandise_sen=0,referrer_user_id='20000000-0000-4000-8000-000000000021' where order_id=oid;
 begin
 perform txv_sandbox_business.issue_mature_reward(oid);
 raise exception 'SELF_REWARD_ACCEPTED';
 exception when raise_exception then if sqlerrm<>'SELF_REWARD_BLOCKED' then raise; end if; end;
 update txv_sandbox_business.reward_order_eligibility set referrer_user_id='20000000-0000-4000-8000-000000000022' where order_id=oid;
 if not txv_sandbox_business.issue_mature_reward(oid) then raise exception 'AWARD_MISSING'; end if;
 if txv_sandbox_business.issue_mature_reward(oid) then raise exception 'DUPLICATE_AWARD'; end if;
 if not exists(select 1 from txv_sandbox_business.reward_awards where order_id=oid and platform_fee_sen=500 and agent_sen=125 and referral_units=10000) then raise exception 'AWARD_AMOUNT'; end if;
end $test$;
do $reverse$
declare oid uuid:='50000000-0000-4000-8000-000000000021'; r text;
begin
 foreach r in array array['anon','authenticated','service_role'] loop
 if has_function_privilege(r,'txv_sandbox_business.reverse_mature_reward(uuid,text,bigint)','EXECUTE') then raise exception 'REVERSE_ACCESS_LEAK'; end if;
 end loop;
 update txv_sandbox_business.reward_order_eligibility set refunded_merchandise_sen=5000 where order_id=oid;
 if not txv_sandbox_business.reverse_mature_reward(oid,'ci_reverse_21a',5000) then raise exception 'REVERSAL_MISSING'; end if;
 if txv_sandbox_business.reverse_mature_reward(oid,'ci_reverse_21a',5000) then raise exception 'DUPLICATE_REVERSAL'; end if;
 if not exists(select 1 from txv_sandbox_business.reward_reversals where refund_id='ci_reverse_21a' and agent_reversal_sen=63 and referral_reversal_units=5000) then raise exception 'PARTIAL_AMOUNT'; end if;
 begin
 perform txv_sandbox_business.reverse_mature_reward(oid,'ci_reverse_bad',6000);
 raise exception 'UNVERIFIED_REFUND_ACCEPTED';
 exception when raise_exception then if sqlerrm<>'REFUND_AMOUNT_MISMATCH' then raise; end if; end;
 update txv_sandbox_business.reward_order_eligibility set refunded_merchandise_sen=10000 where order_id=oid;
 if not txv_sandbox_business.reverse_mature_reward(oid,'ci_reverse_21b',10000) then raise exception 'FINAL_REVERSAL_MISSING'; end if;
 if (select sum(agent_reversal_sen) from txv_sandbox_business.reward_reversals where order_id=oid)<>125 or (select sum(referral_reversal_units) from txv_sandbox_business.reward_reversals where order_id=oid)<>10000 then raise exception 'FULL_REVERSAL_AMOUNT'; end if;
end $reverse$;
do $totals$
declare t record; r text; oid uuid:='50000000-0000-4000-8000-000000000021'; beneficiary uuid:='20000000-0000-4000-8000-000000000022';
begin
 foreach r in array array['anon','authenticated','service_role'] loop
 if has_function_privilege(r,'txv_sandbox_business.reward_earned_totals(uuid)','EXECUTE') then raise exception 'TOTALS_ACCESS_LEAK'; end if;
 end loop;
 select * into t from txv_sandbox_business.reward_earned_totals(beneficiary);
 if t.agent_earned_sen is distinct from 125::numeric or t.agent_reversed_sen is distinct from 125::numeric or t.agent_net_sen is distinct from 0::numeric or t.referral_earned_units is distinct from 10000::numeric or t.referral_reversed_units is distinct from 10000::numeric or t.referral_net_units is distinct from 0::numeric then raise exception 'TOTALS_MISMATCH'; end if;
 select * into t from txv_sandbox_business.reward_earned_totals('20000000-0000-4000-8000-000000000021');
 if t.agent_earned_sen<>0 or t.referral_earned_units<>0 then raise exception 'CROSS_USER_TOTALS'; end if;
 -- Disposable fixture: remove final reversal to verify partial net.
 delete from txv_sandbox_business.reward_reversals where refund_id='ci_reverse_21b' and order_id=oid;
 select * into t from txv_sandbox_business.reward_earned_totals(beneficiary);
 if t.agent_net_sen is distinct from 62::numeric or t.referral_net_units is distinct from 5000::numeric then raise exception 'PARTIAL_TOTALS_MISMATCH'; end if;
end $totals$;
do $reserve$
declare u uuid:='20000000-0000-4000-8000-000000000022'; other_u uuid:='20000000-0000-4000-8000-000000000021'; o uuid:='50000000-0000-4000-8000-000000000031'; o2 uuid:='50000000-0000-4000-8000-000000000032'; l uuid:='40000000-0000-4000-8000-000000000031'; b record;
begin
 insert into txv_sandbox_business.listings(id,status,currency,inventory,price) values(l,'active','MYR',2,100);
 insert into txv_sandbox_business.orders(id,user_id,status,total,currency) values(o,u,'sandbox_reserved',100,'MYR'),(o2,u,'sandbox_reserved',100,'MYR');
 insert into txv_sandbox_business.order_items(order_id,listing_id,quantity,unit_price) values(o,l,1,100),(o2,l,1,100);
 if not txv_sandbox_business.reserve_points_draft(o,u,20) then raise exception 'RESERVE_MISSING'; end if;
 if txv_sandbox_business.reserve_points_draft(o,u,20) then raise exception 'REPLAY'; end if;
 begin
 perform txv_sandbox_business.reserve_points_draft(o2,u,6);
 raise exception 'OVERSPEND_ACCEPTED';
 exception when raise_exception then if sqlerrm<>'INSUFFICIENT_POINTS' then raise; end if; end;
 begin
 perform txv_sandbox_business.reserve_points_draft(o2,other_u,1);
 raise exception 'CROSS_USER_ACCEPTED';
 exception when raise_exception then if sqlerrm<>'ORDER_NOT_ELIGIBLE' then raise; end if; end;
 select * into b from txv_sandbox_business.point_balance_draft(u);
 if b.available_sen is distinct from 5::numeric then raise exception 'BALANCE_MISMATCH'; end if;
end $reserve$;
do $binding$
declare o uuid:='50000000-0000-4000-8000-000000000031'; b record; r text;
begin
 foreach r in array array['anon','authenticated','service_role'] loop
 if has_table_privilege(r,'txv_sandbox_business.point_checkout_bindings','INSERT') or has_table_privilege(r,'txv_sandbox_business.point_checkout_bindings','SELECT') then raise exception 'BINDING_ACCESS_LEAK'; end if;
 end loop;
 insert into txv_sandbox_business.point_checkout_bindings(order_id,stripe_account_id,stripe_session_id,merchandise_sen,shipping_sen,discount_sen) values(o,'acct_test123','cs_test_123',10000,0,20);
 select * into b from txv_sandbox_business.point_checkout_bindings where order_id=o;
 if b.charge_sen<>9980 or b.original_fee_sen<>500 or b.adjusted_fee_sen<>480 then raise exception 'BINDING_AMOUNT_MISMATCH'; end if;
 begin
 update txv_sandbox_business.point_checkout_bindings set discount_sen=501 where order_id=o;
 raise exception 'EXCESS_DISCOUNT_ACCEPTED';
 exception when check_violation then null; end;
 begin
 update txv_sandbox_business.point_checkout_bindings set stripe_session_id='cs_live_123' where order_id=o;
 raise exception 'LIVE_SESSION_ACCEPTED';
 exception when check_violation then null; end;
end $binding$;
do $consume$
declare o uuid:='50000000-0000-4000-8000-000000000031'; u uuid:='20000000-0000-4000-8000-000000000022'; b record; r text;
begin
 foreach r in array array['anon','authenticated','service_role'] loop
 if has_function_privilege(r,'txv_sandbox_business.consume_reserved_points_draft(uuid,uuid)','EXECUTE') or has_table_privilege(r,'txv_sandbox_business.point_consumption_receipts','INSERT') then raise exception 'CONSUME_ACCESS_LEAK'; end if;
 end loop;
 insert into txv_sandbox_business.point_consumption_receipts(order_id,payment_intent_id,stripe_event_id,stripe_account_id,stripe_session_id,amount_received_sen,application_fee_sen,currency,livemode) values(o,'pi_test123','evt_test123','acct_test123','cs_test_123',10000,480,'myr',false);
 begin
 perform txv_sandbox_business.consume_reserved_points_draft(o,u);
 raise exception 'WRONG_AMOUNT_ACCEPTED';
 exception when raise_exception then if sqlerrm<>'RECEIPT_MISMATCH' then raise; end if; end;
 update txv_sandbox_business.point_consumption_receipts set amount_received_sen=9980 where order_id=o;
 if not txv_sandbox_business.consume_reserved_points_draft(o,u) then raise exception 'CONSUME_MISSING'; end if;
 if txv_sandbox_business.consume_reserved_points_draft(o,u) then raise exception 'CONSUME_REPLAY'; end if;
 select * into b from txv_sandbox_business.point_balance_draft(u);
 if b.available_sen is distinct from 5::numeric or b.consumed_units is distinct from 4000::numeric or b.reserved_units is distinct from 0::numeric then raise exception 'CONSUME_BALANCE'; end if;
end $consume$;
do $restore$
declare o uuid:='50000000-0000-4000-8000-000000000031'; u uuid:='20000000-0000-4000-8000-000000000022'; n numeric; r text;
begin
 foreach r in array array['anon','authenticated','service_role'] loop
 if has_function_privilege(r,'txv_sandbox_business.restore_points_draft(uuid,uuid,text,bigint,bigint)','EXECUTE') or has_table_privilege(r,'txv_sandbox_business.point_refund_restorations','INSERT') then raise exception 'RESTORE_ACCESS_LEAK'; end if;
 end loop;
 begin
 perform txv_sandbox_business.restore_points_draft(o,u,'re_test1',5000,5000);
 raise exception 'WRONG_CASH_ACCEPTED';
 exception when raise_exception then if sqlerrm<>'CASH_REFUND_MISMATCH' then raise; end if; end;
 if not txv_sandbox_business.restore_points_draft(o,u,'re_test1',5000,4990) then raise exception 'RESTORE_MISSING'; end if;
 if txv_sandbox_business.restore_points_draft(o,u,'re_test1',5000,4990) then raise exception 'RESTORE_REPLAY'; end if;
 if not txv_sandbox_business.restore_points_draft(o,u,'re_test2',10000,4990) then raise exception 'FINAL_RESTORE_MISSING'; end if;
 select sum(restored_units) into n from txv_sandbox_business.point_refund_restorations where order_id=o;
 if n is distinct from 4000::numeric then raise exception 'RESTORE_TOTAL'; end if;
 select available_sen into n from txv_sandbox_business.point_balance_draft(u);
 if n is distinct from 25::numeric then raise exception 'RESTORED_BALANCE_MISMATCH'; end if;
 update txv_sandbox_business.orders set status='sandbox_cancelled' where id=o;
 begin
 perform txv_sandbox_business.release_cancelled_points_draft(o,u);
 raise exception 'UNVERIFIED_CANCEL_ACCEPTED';
 exception when raise_exception then if sqlerrm<>'DISCOUNT_CHECKOUT_CANCELLATION_UNVERIFIED' then raise; end if; end;
end $restore$;
rollback;
