-- Sandbox only. No activation row is seeded by this migration.
begin;
create table txv_isolated_payments_private.recovery_cutover (
 singleton boolean primary key default true check(singleton),
 guard_started_at timestamptz not null default clock_timestamp()
);
alter table txv_isolated_payments_private.recovery_cutover enable row level security;
revoke all on txv_isolated_payments_private.recovery_cutover from public,anon,authenticated,service_role;
create function txv_isolated_payments_private.release_unattempted_guarded(p_order uuid)
returns text language plpgsql security invoker set search_path='' as $$
declare cutoff timestamptz;
begin
 select guard_started_at into cutoff from txv_isolated_payments_private.recovery_cutover where singleton=true for share;
 if cutoff is null then raise exception 'RECOVERY_NOT_ACTIVATED'; end if;
 return txv_isolated_payments_private.release_unattempted(p_order,cutoff);
end $$;
revoke all on function txv_isolated_payments_private.release_unattempted_guarded(uuid) from public,anon,authenticated,service_role;
commit;
