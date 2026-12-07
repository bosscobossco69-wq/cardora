-- Draft only: isolated reward records, no payouts or redemption.
-- Apply only after isolated-demo-atomic.sql in disposable CI.
begin;
create table txv_sandbox_business.reward_awards(
 order_id uuid primary key references txv_sandbox_business.orders(id),
 agent_user_id uuid references txv_sandbox_business.users(id),
 referrer_user_id uuid references txv_sandbox_business.users(id),
 merchandise_sen bigint not null check(merchandise_sen between 1 and 99999999),
 platform_fee_sen bigint not null check(platform_fee_sen=(merchandise_sen*5+50)/100),
 agent_sen bigint not null check(agent_sen=case when agent_user_id is null then 0 else (platform_fee_sen*25+50)/100 end),
 referral_units bigint not null check(referral_units=case when referrer_user_id is null then 0 else merchandise_sen end),
 created_at timestamptz not null default now(),
 check((platform_fee_sen-agent_sen)*200>=referral_units)
);
create table txv_sandbox_business.reward_reversals(
 refund_id text primary key check(length(refund_id) between 1 and 255),
 order_id uuid not null references txv_sandbox_business.reward_awards(order_id),
 cumulative_merchandise_refund_sen bigint not null check(cumulative_merchandise_refund_sen>0),
 agent_reversal_sen bigint not null check(agent_reversal_sen>=0),
 referral_reversal_units bigint not null check(referral_reversal_units>=0),
 created_at timestamptz not null default now(),
 unique(order_id,cumulative_merchandise_refund_sen)
);
alter table txv_sandbox_business.reward_awards enable row level security;
alter table txv_sandbox_business.reward_reversals enable row level security;
revoke all on txv_sandbox_business.reward_awards,txv_sandbox_business.reward_reversals from public,anon,authenticated,service_role;
-- No runtime write grants until trusted attribution, maturity and atomic refund RPC exist.
commit;
