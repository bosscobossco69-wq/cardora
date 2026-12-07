-- Isolated draft only. Caller must be a trusted verified refund ingestion
-- transaction; no runtime grants. Cumulative merchandise excludes shipping.
begin;
create function txv_sandbox_business.reverse_mature_reward(p_order_id uuid,p_refund_id text,p_cumulative_sen bigint)
returns boolean language plpgsql security invoker set search_path=pg_catalog as $fn$
declare a txv_sandbox_business.reward_awards%rowtype;
e txv_sandbox_business.reward_order_eligibility%rowtype;
r txv_sandbox_business.reward_reversals%rowtype;
prev bigint;
begin
 if p_refund_id is null or length(p_refund_id) not between 1 and 255 or p_cumulative_sen is null then raise exception 'INVALID_REFUND'; end if;
 perform 1 from txv_sandbox_business.orders where id=p_order_id for update;
 if not found then raise exception 'ORDER_MISSING'; end if;
 select * into e from txv_sandbox_business.reward_order_eligibility where order_id=p_order_id for update;
 if not found then raise exception 'ELIGIBILITY_MISSING'; end if;
 select * into a from txv_sandbox_business.reward_awards where order_id=p_order_id for update;
 if not found then raise exception 'AWARD_MISSING'; end if;
 select * into r from txv_sandbox_business.reward_reversals where refund_id=p_refund_id;
 if found then
 if r.order_id=p_order_id and r.cumulative_merchandise_refund_sen=p_cumulative_sen then return false; end if;
 raise exception 'REFUND_ID_CONFLICT';
 end if;
 select coalesce(max(cumulative_merchandise_refund_sen),0) into prev from txv_sandbox_business.reward_reversals where order_id=p_order_id;
 if p_cumulative_sen<=prev or p_cumulative_sen>a.merchandise_sen or p_cumulative_sen<>e.refunded_merchandise_sen then raise exception 'REFUND_AMOUNT_MISMATCH'; end if;
 insert into txv_sandbox_business.reward_reversals(refund_id,order_id,cumulative_merchandise_refund_sen,agent_reversal_sen,referral_reversal_units)
 values(p_refund_id,p_order_id,p_cumulative_sen,
 (a.agent_sen*p_cumulative_sen+a.merchandise_sen/2)/a.merchandise_sen-(a.agent_sen*prev+a.merchandise_sen/2)/a.merchandise_sen,
 case when a.referrer_user_id is null then 0 else p_cumulative_sen-prev end);
 return true;
end $fn$;
revoke all on function txv_sandbox_business.reverse_mature_reward(uuid,text,bigint) from public,anon,authenticated,service_role;
commit;
