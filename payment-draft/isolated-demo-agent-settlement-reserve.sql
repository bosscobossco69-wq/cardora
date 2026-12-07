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
commit;
