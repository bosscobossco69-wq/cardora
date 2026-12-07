-- Isolated draft only. No runtime grants; trusted payment and attribution
-- ingestion must be implemented before any award can be issued.
begin;
create table txv_sandbox_business.reward_order_eligibility(
 order_id uuid primary key references txv_sandbox_business.orders(id),
 agent_user_id uuid references txv_sandbox_business.users(id),
 referrer_user_id uuid references txv_sandbox_business.users(id),
 merchandise_sen bigint not null check(merchandise_sen between 1 and 99999999),
 verified_payment_id text not null unique check(length(verified_payment_id) between 1 and 255),
 completed_at timestamptz not null,
 eligible_after timestamptz not null check(eligible_after>completed_at),
 refund_pending boolean not null default true,
 dispute_pending boolean not null default true,
 refunded_merchandise_sen bigint not null default 0 check(refunded_merchandise_sen between 0 and merchandise_sen)
);
alter table txv_sandbox_business.reward_order_eligibility enable row level security;
revoke all on txv_sandbox_business.reward_order_eligibility from public,anon,authenticated,service_role;
-- Owner-only draft procedure; no caller-supplied monetary or beneficiary values.
-- Partial refunds before maturity remain blocked until award policy is finalized.
create function txv_sandbox_business.issue_mature_reward(p_order_id uuid)
returns boolean language plpgsql security invoker set search_path=pg_catalog as $fn$
declare e txv_sandbox_business.reward_order_eligibility%rowtype;
o txv_sandbox_business.orders%rowtype;
fee bigint;
begin
 select * into o from txv_sandbox_business.orders where id=p_order_id for update;
 if not found or o.status<>'completed' then return false; end if;
 select * into e from txv_sandbox_business.reward_order_eligibility where order_id=p_order_id for update;
 if not found or e.eligible_after>clock_timestamp() or e.refund_pending or e.dispute_pending or e.refunded_merchandise_sen<>0 then return false; end if;
 if e.agent_user_id=o.user_id or e.referrer_user_id=o.user_id then raise exception 'SELF_REWARD_BLOCKED'; end if;
 fee:=(e.merchandise_sen*5+50)/100;
 insert into txv_sandbox_business.reward_awards(order_id,agent_user_id,referrer_user_id,merchandise_sen,platform_fee_sen,agent_sen,referral_units)
 values(p_order_id,e.agent_user_id,e.referrer_user_id,e.merchandise_sen,fee,case when e.agent_user_id is null then 0 else (fee*25+50)/100 end,case when e.referrer_user_id is null then 0 else e.merchandise_sen end)
 on conflict(order_id) do nothing;
 return found;
end $fn$;
revoke all on function txv_sandbox_business.issue_mature_reward(uuid) from public,anon,authenticated,service_role;
commit;
