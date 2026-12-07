-- Owner-only prototype; reservation is not authorization to transfer money.
begin;
create function txv_sandbox_business.reserve_agent_settlement_draft(p_id uuid,p_user uuid,p_amount bigint)
returns boolean language plpgsql security invoker set search_path=pg_catalog as $fn$
declare s txv_sandbox_business.agent_settlements%rowtype; available numeric;
begin
 if p_id is null or p_amount is null or p_amount not between 1 and 99999999 then raise exception 'INVALID_SETTLEMENT'; end if;
 perform 1 from txv_sandbox_business.users where id=p_user and status='active' for update;
 if not found then raise exception 'USER_NOT_ELIGIBLE'; end if;
 select * into s from txv_sandbox_business.agent_settlements where id=p_id;
 if found then
 if s.agent_user_id=p_user and s.amount_sen=p_amount and s.state='reserved' then return false; end if;
 raise exception 'SETTLEMENT_CONFLICT';
 end if;
 select unallocated_sen into available from txv_sandbox_business.agent_settlement_totals_draft(p_user);
 if available is null or available<p_amount then raise exception 'INSUFFICIENT_COMMISSION'; end if;
 insert into txv_sandbox_business.agent_settlements(id,agent_user_id,amount_sen) values(p_id,p_user,p_amount);
 return true;
end $fn$;
revoke all on function txv_sandbox_business.reserve_agent_settlement_draft(uuid,uuid,bigint) from public,anon,authenticated,service_role;
-- Runtime activation requires approved agent verification, shared reward locks,
-- settlement policy, funding reconciliation and verified payout integration.
-- Owner-only accounting reconciliation; never initiates a transfer.
create function txv_sandbox_business.reconcile_agent_settlement_draft(p_id uuid,p_user uuid,p_amount bigint,p_reference text,p_paid boolean)
returns boolean language plpgsql security invoker set search_path=pg_catalog as $fn$
declare s txv_sandbox_business.agent_settlements%rowtype; target text;
begin
 if p_paid is null or p_amount is null or p_reference is null or p_reference !~ '^sandbox_[A-Za-z0-9_]+ raise exception 'INVALID_SETTLEMENT_RECEIPT'; end if;
 perform 1 from txv_sandbox_business.users where id=p_user for update;
 if not found then raise exception 'USER_MISSING'; end if;
 select * into strict s from txv_sandbox_business.agent_settlements where id=p_id for update;
 if s.agent_user_id is distinct from p_user or s.amount_sen<>p_amount then raise exception 'SETTLEMENT_RECEIPT_MISMATCH'; end if;
 target:=case when p_paid then 'paid' else 'released' end;
 if s.state=target and s.external_reference=p_reference then return false; end if;
 if s.state<>'reserved' then raise exception 'SETTLEMENT_FINALIZED'; end if;
 update txv_sandbox_business.agent_settlements set state=target,external_reference=p_reference where id=p_id;
 return true;
end $fn$;
revoke all on function txv_sandbox_business.reconcile_agent_settlement_draft(uuid,uuid,bigint,text,boolean) from public,anon,authenticated,service_role;
commit;
 then raise exception 'INVALID_SETTLEMENT_RECEIPT'; end if;
 perform 1 from txv_sandbox_business.users where id=p_user for update;
 if not found then raise exception 'USER_MISSING'; end if;
 select * into strict s from txv_sandbox_business.agent_settlements where id=p_id for update;
 if s.agent_user_id is distinct from p_user or s.amount_sen<>p_amount then raise exception 'SETTLEMENT_RECEIPT_MISMATCH'; end if;
 target:=case when p_paid then 'paid' else 'released' end;
 if s.state=target and s.external_reference=p_reference then return false; end if;
 if s.state<>'reserved' then raise exception 'SETTLEMENT_FINALIZED'; end if;
 update txv_sandbox_business.agent_settlements set state=target,external_reference=p_reference where id=p_id;
 return true;
end $fn$;
revoke all on function txv_sandbox_business.reconcile_agent_settlement_draft(uuid,uuid,bigint,text,boolean) from public,anon,authenticated,service_role;
commit;
