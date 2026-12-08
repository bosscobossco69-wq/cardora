begin;
do $$
declare r text;
begin
 if exists(select 1 from txv_isolated_payments_private.recovery_cutover) then raise exception 'UNEXPECTED_ACTIVATION'; end if;
 begin
 perform txv_isolated_payments_private.release_unattempted_guarded(gen_random_uuid());
 raise exception 'EXPECTED_DISABLED';
 exception when raise_exception then if sqlerrm<>'RECOVERY_NOT_ACTIVATED' then raise; end if; end;
 foreach r in array array['anon','authenticated','service_role'] loop
 if has_table_privilege(r,'txv_isolated_payments_private.recovery_cutover','INSERT,UPDATE,DELETE,SELECT')
 or has_function_privilege(r,'txv_isolated_payments_private.release_unattempted_guarded(uuid)','EXECUTE')
 or has_function_privilege(r,'txv_isolated_payments_private.release_unattempted(uuid,timestamptz)','EXECUTE') then raise exception 'CUTOVER_ACCESS_LEAK'; end if;
 end loop;
 insert into txv_isolated_payments_private.recovery_cutover default values;
 begin
 insert into txv_isolated_payments_private.recovery_cutover default values;
 raise exception 'DUPLICATE_CUTOVER_ACCEPTED';
 exception when unique_violation then null; end;
end $$;
rollback;
