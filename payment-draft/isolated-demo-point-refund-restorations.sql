-- Isolated refund restoration ledger. No runtime grants or receipt ingestion.
begin;
create table txv_sandbox_business.point_refund_restorations(
 refund_id text primary key check(refund_id ~ '^re_[A-Za-z0-9]+$'),
 order_id uuid not null references txv_sandbox_business.point_consumption_receipts(order_id),
 cumulative_merchandise_sen bigint not null check(cumulative_merchandise_sen between 1 and 99999999),
 restored_sen bigint not null check(restored_sen between 0 and 99999999),
 restored_units bigint generated always as (restored_sen*200) stored,
 created_at timestamptz not null default now(),
 unique(order_id,cumulative_merchandise_sen)
);
alter table txv_sandbox_business.point_refund_restorations enable row level security;
revoke all on txv_sandbox_business.point_refund_restorations from public,anon,authenticated,service_role;
-- No balance credit until verified refund ingestion, cumulative caps,
-- cash/points reconciliation and approved refund policy are implemented.
commit;
