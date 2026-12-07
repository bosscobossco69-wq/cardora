begin;
insert into auth.users(id) values ('10000000-0000-4000-8000-000000000021'),('10000000-0000-4000-8000-000000000022');
insert into txv_sandbox_business.users(id,auth_user_id,status,role) values ('20000000-0000-4000-8000-000000000021','10000000-0000-4000-8000-000000000021','active','user'),('20000000-0000-4000-8000-000000000022','10000000-0000-4000-8000-000000000022','active','user');
insert into txv_sandbox_business.orders(id,user_id,status,total,currency) values ('50000000-0000-4000-8000-000000000021','20000000-0000-4000-8000-000000000021','completed',100,'MYR');
insert into txv_sandbox_business.reward_order_eligibility(order_id,agent_user_id,referrer_user_id,merchandise_sen,verified_payment_id,completed_at,eligible_after) values ('50000000-0000-4000-8000-000000000021','20000000-0000-4000-8000-000000000022','20000000-0000-4000-8000-000000000022',10000,'ci_payment_21',now()-interval '2 days',now()-interval '1 day');
do $partner$
declare u uuid:='20000000-0000-4000-8000-000000000022'; r text;
begin
 if txv_sandbox_business.partner_approved_draft(u,'agent') then raise exception 'DEFAULT_ALLOW'; end if;
 update txv_sandbox_business.reward_order_eligibility set refund_pending=false,dispute_pending=false;
 begin
 perform txv_sandbox_business.issue_mature_reward('50000000-0000-4000-8000-000000000021');
 raise exception 'UNAPPROVED_AWARD_ACCEPTED';
 exception when raise_exception then if sqlerrm<>'AGENT_NOT_APPROVED' then raise; end if; end;
 if not txv_sandbox_business.submit_partner_application_draft(u,'agent') then raise exception 'SUBMIT_FAILED'; end if;
 if txv_sandbox_business.submit_partner_application_draft(u,'agent') then raise exception 'DUPLICATE_APPLICATION'; end if;
 if txv_sandbox_business.partner_approved_draft(u,'agent') then raise exception 'PENDING_ALLOW'; end if;
 if not txv_sandbox_business.decide_partner_application_draft(u,'agent','approved','ci_approval') then raise exception 'APPROVAL_FAILED'; end if;
 if not txv_sandbox_business.partner_approved_draft(u,'agent') or txv_sandbox_business.partner_approved_draft(u,'seller') then raise exception 'ROLE_ISOLATION'; end if;
 if not txv_sandbox_business.issue_mature_reward('50000000-0000-4000-8000-000000000021') then raise exception 'APPROVED_AWARD_MISSING'; end if;
 if not txv_sandbox_business.reserve_agent_settlement_draft('60000000-0000-4000-8000-000000000041',u,40) then raise exception 'APPROVED_RESERVE_MISSING'; end if;
 if not txv_sandbox_business.submit_partner_application_draft(u,'seller') then raise exception 'DUAL_APPLICATION_FAILED'; end if;
 if not txv_sandbox_business.decide_partner_application_draft(u,'agent','suspended','ci_suspend') then raise exception 'SUSPEND_FAILED'; end if;
 if txv_sandbox_business.partner_approved_draft(u,'agent') then raise exception 'SUSPENDED_ALLOW'; end if;
 begin
 perform txv_sandbox_business.reserve_agent_settlement_draft('60000000-0000-4000-8000-000000000042',u,20);
 raise exception 'SUSPENDED_RESERVE_ACCEPTED';
 exception when raise_exception then if sqlerrm<>'AGENT_NOT_APPROVED' then raise; end if; end;
 if not txv_sandbox_business.decide_partner_application_draft(u,'seller','approved','ci_seller_approval') then raise exception 'SELLER_APPROVAL_FAILED'; end if;
 if not txv_sandbox_business.partner_approved_draft(u,'seller') then raise exception 'SELLER_APPROVAL_MISSING'; end if;
 foreach r in array array['anon','authenticated','service_role'] loop
 if has_function_privilege(r,'txv_sandbox_business.decide_partner_application_draft(uuid,text,text,text)','EXECUTE') or has_table_privilege(r,'txv_sandbox_business.partner_applications','UPDATE') then raise exception 'APPROVAL_ACCESS_LEAK'; end if;
 end loop;
end $partner$;
insert into txv_sandbox_business.seller_profiles(id,user_id,status,verification_status) values ('30000000-0000-4000-8000-000000000021','20000000-0000-4000-8000-000000000022','approved','verified');
insert into txv_sandbox_business.listings(id,status,currency,inventory,price) values ('40000000-0000-4000-8000-000000000021','active','MYR',2,100);
insert into txv_sandbox_business.listing_details values ('40000000-0000-4000-8000-000000000021','30000000-0000-4000-8000-000000000021',5);
do $seller$
declare u uuid:='20000000-0000-4000-8000-000000000022'; a uuid:='10000000-0000-4000-8000-000000000021'; l uuid:='40000000-0000-4000-8000-000000000021'; o uuid:='50000000-0000-4000-8000-000000000022'; o2 uuid:='50000000-0000-4000-8000-000000000023';
begin
 perform public.txv_isolated_sandbox_create_order(o,a,l,1);
 if not exists(select 1 from txv_sandbox_business.orders where id=o) then raise exception 'APPROVED_ORDER_MISSING'; end if;
 perform txv_sandbox_business.decide_partner_application_draft(u,'seller','suspended','ci_seller_suspend');
 begin
 perform public.txv_isolated_sandbox_create_order(o2,a,l,1);
 raise exception 'SUSPENDED_SELLER_ACCEPTED';
 exception when raise_exception then if sqlerrm<>'SELLER_NOT_APPROVED' then raise; end if; end;
 if exists(select 1 from txv_sandbox_business.orders where id=o2) or (select inventory from txv_sandbox_business.listings where id=l)<>1 then raise exception 'SELLER_ROLLBACK_FAILED'; end if;
end $seller$;
do $dashboard$
declare d jsonb; r text;
begin
 d:=public.txv_isolated_member_dashboard('10000000-0000-4000-8000-000000000022');
 if d->>'sellerStatus' is distinct from 'suspended' or d->>'agentStatus' is distinct from 'suspended' or (d->'commission'->>'reserved_sen')::numeric is distinct from 40::numeric then raise exception 'DASHBOARD_MISMATCH'; end if;
 d:=public.txv_isolated_member_dashboard('10000000-0000-4000-8000-000000000021');
 if d->>'agentStatus' is distinct from 'not_applied' or (d->'commission'->>'reserved_sen')::numeric is distinct from 0::numeric then raise exception 'DASHBOARD_CROSS_USER'; end if;
 foreach r in array array['anon','authenticated','service_role'] loop
 if has_function_privilege(r,'public.txv_isolated_member_dashboard(uuid)','EXECUTE') then raise exception 'DASHBOARD_ACCESS_LEAK'; end if;
 end loop;
end $dashboard$;
do $application$
begin
 if not public.txv_isolated_submit_partner('10000000-0000-4000-8000-000000000021','seller') then raise exception 'APPLICATION_MISSING'; end if;
 if public.txv_isolated_submit_partner('10000000-0000-4000-8000-000000000021','seller') then raise exception 'APPLICATION_REPLAY'; end if;
 if public.txv_isolated_member_dashboard('10000000-0000-4000-8000-000000000021')->>'sellerStatus' is distinct from 'pending' then raise exception 'APPLICATION_STATUS_MISMATCH'; end if;
 if has_function_privilege('authenticated','public.txv_isolated_submit_partner(uuid,text)','EXECUTE') or has_function_privilege('service_role','public.txv_isolated_submit_partner(uuid,text)','EXECUTE') or has_function_privilege('anon','public.txv_isolated_submit_partner(uuid,text)','EXECUTE') then raise exception 'APPLICATION_ACCESS_LEAK'; end if;
end $application$;
rollback;
