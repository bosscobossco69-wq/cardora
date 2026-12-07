-- Isolated application workflow; no public/runtime grants.
begin;
create table txv_sandbox_business.partner_applications(
 user_id uuid not null references txv_sandbox_business.users(id),
 kind text not null check(kind in ('seller','agent')),
 status text not null default 'pending' check(status in ('pending','approved','rejected','suspended')),
 submitted_at timestamptz not null default now(),
 decided_at timestamptz,
 decision_reference text,
 primary key(user_id,kind),
 check((status='pending' and decided_at is null and decision_reference is null) or (status<>'pending' and decided_at is not null and decision_reference is not null))
);
alter table txv_sandbox_business.partner_applications enable row level security;
revoke all on txv_sandbox_business.partner_applications from public,anon,authenticated,service_role;
create function txv_sandbox_business.submit_partner_application_draft(p_user uuid,p_kind text)
returns boolean language plpgsql security invoker set search_path=pg_catalog as $fn$
begin
 perform 1 from txv_sandbox_business.users where id=p_user and status='active' for update;
 if not found then raise exception 'USER_NOT_ELIGIBLE'; end if;
 insert into txv_sandbox_business.partner_applications(user_id,kind) values(p_user,p_kind) on conflict do nothing;
 return found;
end $fn$;
create function txv_sandbox_business.decide_partner_application_draft(p_user uuid,p_kind text,p_status text,p_reference text)
returns boolean language plpgsql security invoker set search_path=pg_catalog as $fn$
declare a txv_sandbox_business.partner_applications%rowtype;
begin
 if p_status is null or p_status not in ('approved','rejected','suspended') or nullif(trim(p_reference),'') is null then raise exception 'INVALID_DECISION'; end if;
 perform 1 from txv_sandbox_business.users where id=p_user and status='active' for update;
 if not found then raise exception 'USER_NOT_ELIGIBLE'; end if;
 select * into strict a from txv_sandbox_business.partner_applications where user_id=p_user and kind=p_kind for update;
 if a.status=p_status and a.decision_reference=p_reference then return false; end if;
 if not ((a.status='pending' and p_status in ('approved','rejected')) or (a.status='approved' and p_status='suspended')) then raise exception 'INVALID_TRANSITION'; end if;
 update txv_sandbox_business.partner_applications set status=p_status,decided_at=now(),decision_reference=p_reference where user_id=p_user and kind=p_kind;
 return true;
end $fn$;
create function txv_sandbox_business.partner_approved_draft(p_user uuid,p_kind text)
returns boolean language sql stable security invoker set search_path=pg_catalog as $fn$
 select exists(select 1 from txv_sandbox_business.partner_applications a join txv_sandbox_business.users u on u.id=a.user_id where a.user_id=p_user and a.kind=p_kind and a.status='approved' and u.status='active');
$fn$;
revoke all on function txv_sandbox_business.submit_partner_application_draft(uuid,text),txv_sandbox_business.decide_partner_application_draft(uuid,text,text,text),txv_sandbox_business.partner_approved_draft(uuid,text) from public,anon,authenticated,service_role;
-- Trusted admin identity and seller verification integration required before activation.
-- Enforce approval on new commission awards and settlement reservations.
create function txv_sandbox_business.enforce_agent_approval_draft()
returns trigger language plpgsql security invoker set search_path=pg_catalog as $fn$
declare uid uuid;
begin
 uid:=new.agent_user_id;
 if uid is not null then
 perform 1 from txv_sandbox_business.users where id=uid for update;
 if not txv_sandbox_business.partner_approved_draft(uid,'agent') then raise exception 'AGENT_NOT_APPROVED'; end if;
 end if;
 return new;
end $fn$;
revoke all on function txv_sandbox_business.enforce_agent_approval_draft() from public,anon,authenticated,service_role;
create trigger require_approved_agent_award before insert on txv_sandbox_business.reward_awards for each row execute function txv_sandbox_business.enforce_agent_approval_draft();
create trigger require_approved_agent_reservation before insert on txv_sandbox_business.agent_settlements for each row execute function txv_sandbox_business.enforce_agent_approval_draft();
-- Block new inventory reservations for unapproved sellers, including direct RPC calls.
create function txv_sandbox_business.enforce_seller_approval_draft()
returns trigger language plpgsql security invoker set search_path=pg_catalog as $fn$
declare uid uuid;
begin
 select user_id into strict uid from txv_sandbox_business.seller_profiles where id=new.seller_profile_id;
 perform 1 from txv_sandbox_business.users where id=uid for update;
 if not txv_sandbox_business.partner_approved_draft(uid,'seller') then raise exception 'SELLER_NOT_APPROVED'; end if;
 return new;
end $fn$;
revoke all on function txv_sandbox_business.enforce_seller_approval_draft() from public,anon,authenticated,service_role;
create trigger require_approved_seller_reservation before insert on txv_isolated_payments_private.sandbox_inventory_reservations for each row execute function txv_sandbox_business.enforce_seller_approval_draft();
-- Read-only member dashboard contract. No runtime grants until isolated deployment.
create function public.txv_isolated_member_dashboard(p_auth_user uuid)
returns jsonb language plpgsql stable security invoker set search_path=pg_catalog as $fn$
declare uid uuid; result jsonb;
begin
 select id into strict uid from txv_sandbox_business.users where auth_user_id=p_auth_user and status='active';
 select jsonb_build_object('sellerStatus',coalesce((select status from txv_sandbox_business.partner_applications where user_id=uid and kind='seller'),'not_applied'),'agentStatus',coalesce((select status from txv_sandbox_business.partner_applications where user_id=uid and kind='agent'),'not_applied'),'points',to_jsonb(p),'commission',to_jsonb(a)) into result
 from txv_sandbox_business.point_balance_draft(uid) p cross join txv_sandbox_business.agent_settlement_totals_draft(uid) a;
 return result;
end $fn$;
revoke all on function public.txv_isolated_member_dashboard(uuid) from public,anon,authenticated,service_role;
-- Auth identity mapping for application submission; caller must verify token.
create function public.txv_isolated_submit_partner(p_auth_user uuid,p_kind text)
returns boolean language plpgsql security invoker set search_path=pg_catalog as $fn$
declare uid uuid;
begin
 if p_kind is null or p_kind not in ('seller','agent') then raise exception 'INVALID_KIND'; end if;
 select id into strict uid from txv_sandbox_business.users where auth_user_id=p_auth_user and status='active';
 return txv_sandbox_business.submit_partner_application_draft(uid,p_kind);
end $fn$;
revoke all on function public.txv_isolated_submit_partner(uuid,text) from public,anon,authenticated,service_role;
commit;
