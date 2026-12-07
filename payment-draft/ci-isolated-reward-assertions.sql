-- Disposable CI only.
begin;
insert into auth.users(id) values ('10000000-0000-4000-8000-000000000011');
insert into txv_sandbox_business.users(id,auth_user_id,status,role) values ('20000000-0000-4000-8000-000000000011','10000000-0000-4000-8000-000000000011','active','user');
insert into txv_sandbox_business.orders(id,user_id,status,total,currency) values ('50000000-0000-4000-8000-000000000011','20000000-0000-4000-8000-000000000011','completed',100,'MYR');
do $check$
declare r text; t text; p text;
begin
 foreach r in array array['anon','authenticated','service_role'] loop
 foreach t in array array['reward_awards','reward_reversals'] loop
 foreach p in array array['SELECT','INSERT','UPDATE','DELETE','TRUNCATE'] loop
 if has_table_privilege(r,'txv_sandbox_business.'||t,p) then raise exception 'REWARD_ACCESS_LEAK'; end if;
 end loop;
 end loop;
 end loop;
 insert into txv_sandbox_business.reward_awards(order_id,merchandise_sen,platform_fee_sen,agent_sen,referral_units) values ('50000000-0000-4000-8000-000000000011',10000,500,0,0);
 begin
 insert into txv_sandbox_business.reward_awards select * from txv_sandbox_business.reward_awards where order_id='50000000-0000-4000-8000-000000000011';
 raise exception 'DUPLICATE_AWARD_ACCEPTED';
 exception when unique_violation then null; end;
 begin
 update txv_sandbox_business.reward_awards set platform_fee_sen=501 where order_id='50000000-0000-4000-8000-000000000011';
 raise exception 'INVALID_FEE_ACCEPTED';
 exception when check_violation then null; end;
 insert into txv_sandbox_business.reward_reversals(refund_id,order_id,cumulative_merchandise_refund_sen,agent_reversal_sen,referral_reversal_units) values ('ci_refund_1','50000000-0000-4000-8000-000000000011',5000,0,0);
 begin
 insert into txv_sandbox_business.reward_reversals select * from txv_sandbox_business.reward_reversals where refund_id='ci_refund_1';
 raise exception 'DUPLICATE_REFUND_ACCEPTED';
 exception when unique_violation then null; end;
end $check$;
rollback;
