-- Owner-only isolated draft. Earned net rewards, not spendable or payable balances.
-- Redemption and payout ledgers must be integrated before exposing available balances.
begin;
create function txv_sandbox_business.reward_earned_totals(p_user_id uuid)
returns table(agent_earned_sen numeric,agent_reversed_sen numeric,agent_net_sen numeric,referral_earned_units numeric,referral_reversed_units numeric,referral_net_units numeric)
language sql stable security invoker set search_path=pg_catalog as $fn$
 with reversals as (
 select r.order_id,sum(r.agent_reversal_sen) as agent_sen,sum(r.referral_reversal_units) as referral_units
 from txv_sandbox_business.reward_reversals r
 join txv_sandbox_business.reward_awards a on a.order_id=r.order_id
 where a.agent_user_id=p_user_id or a.referrer_user_id=p_user_id
 group by r.order_id
 ), totals as (
 select coalesce(sum(a.agent_sen) filter(where a.agent_user_id=p_user_id),0) ae,
 coalesce(sum(r.agent_sen) filter(where a.agent_user_id=p_user_id),0) ar,
 coalesce(sum(a.referral_units) filter(where a.referrer_user_id=p_user_id),0) pe,
 coalesce(sum(r.referral_units) filter(where a.referrer_user_id=p_user_id),0) pr
 from txv_sandbox_business.reward_awards a left join reversals r on r.order_id=a.order_id
 where a.agent_user_id=p_user_id or a.referrer_user_id=p_user_id
 )
 select ae,ar,ae-ar,pe,pr,pe-pr from totals;
$fn$;
revoke all on function txv_sandbox_business.reward_earned_totals(uuid) from public,anon,authenticated,service_role;
commit;
