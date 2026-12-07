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
rollback;
