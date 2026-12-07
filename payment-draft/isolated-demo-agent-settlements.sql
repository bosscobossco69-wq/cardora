-- Isolated accounting draft, not payout authorization.
begin;
create table txv_sandbox_business.agent_settlements(
 id uuid primary key,
 agent_user_id uuid not null references txv_sandbox_business.users(id),
 amount_sen bigint not null check(amount_sen between 1 and 99999999),
 state text not null default 'reserved' check(state in ('reserved','paid','released')),
 external_reference text unique,
 created_at timestamptz not null default now(),
 check(state<>'paid' or external_reference is not null)
);
alter table txv_sandbox_business.agent_settlements enable row level security;
revoke all on txv_sandbox_business.agent_settlements from public,anon,authenticated,service_role;
create index agent_settlements_user_idx on txv_sandbox_business.agent_settlements(agent_user_id);
create function txv_sandbox_business.agent_settlement_totals_draft(p_user uuid)
returns table(net_earned_sen numeric,reserved_sen numeric,paid_sen numeric,unallocated_sen numeric,deficit_sen numeric)
language sql stable security invoker set search_path=pg_catalog as $fn$
 with e as (select agent_net_sen as earned from txv_sandbox_business.reward_earned_totals(p_user)),
 s as (select coalesce(sum(amount_sen) filter(where state='reserved'),0) as reserved,
 coalesce(sum(amount_sen) filter(where state='paid'),0) as paid
 from txv_sandbox_business.agent_settlements where agent_user_id=p_user)
 select earned,reserved,paid,greatest(0,earned-reserved-paid),greatest(0,reserved+paid-earned) from e cross join s;
$fn$;
revoke all on function txv_sandbox_business.agent_settlement_totals_draft(uuid) from public,anon,authenticated,service_role;
-- No payout writes or runtime grants. Approval, reconciliation and shared locks required.
commit;
