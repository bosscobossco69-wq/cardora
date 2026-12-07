-- Isolated draft. No redemption or checkout runtime access.
begin;
create table txv_sandbox_business.point_redemptions(
 order_id uuid primary key references txv_sandbox_business.orders(id),
 user_id uuid not null references txv_sandbox_business.users(id),
 discount_sen bigint not null check(discount_sen between 1 and 99999999),
 point_units bigint generated always as (discount_sen*200) stored,
 state text not null check(state in ('reserved','consumed','released')),
 created_at timestamptz not null default now()
);
create index point_redemptions_user_idx on txv_sandbox_business.point_redemptions(user_id);
alter table txv_sandbox_business.point_redemptions enable row level security;
revoke all on txv_sandbox_business.point_redemptions from public,anon,authenticated,service_role;
create function txv_sandbox_business.point_balance_draft(p_user_id uuid)
returns table(net_earned_units numeric,reserved_units numeric,consumed_units numeric,available_sen numeric,deficit_units numeric)
language sql stable security invoker set search_path=pg_catalog as $fn$
 with e as (select referral_net_units as earned from txv_sandbox_business.reward_earned_totals(p_user_id)),
 d as (select coalesce(sum(point_units) filter(where state='reserved'),0) as reserved,
 coalesce(sum(point_units) filter(where state='consumed'),0) as consumed
 from txv_sandbox_business.point_redemptions where user_id=p_user_id)
 select earned,reserved,consumed,greatest(0,floor((earned-reserved-consumed)/200)),greatest(0,reserved+consumed-earned) from e cross join d;
$fn$;
revoke all on function txv_sandbox_business.point_balance_draft(uuid) from public,anon,authenticated,service_role;
-- No writes until order ownership, card eligibility, funding and serialized reservation are implemented.
commit;
