begin;
insert into auth.users(id) values ('10000000-0000-4000-8000-000000000021'),('10000000-0000-4000-8000-000000000022');
insert into txv_sandbox_business.users(id,auth_user_id,status,role) values ('20000000-0000-4000-8000-000000000021','10000000-0000-4000-8000-000000000021','active','user'),('20000000-0000-4000-8000-000000000022','10000000-0000-4000-8000-000000000022','active','user');
insert into txv_sandbox_business.orders(id,user_id,status,total,currency) values ('50000000-0000-4000-8000-000000000021','20000000-0000-4000-8000-000000000021','completed',100,'MYR');
insert into txv_sandbox_business.reward_order_eligibility(order_id,agent_user_id,referrer_user_id,merchandise_sen,verified_payment_id,completed_at,eligible_after) values ('50000000-0000-4000-8000-000000000021','20000000-0000-4000-8000-000000000022','20000000-0000-4000-8000-000000000022',10000,'ci_payment_21',now()-interval '2 days',now()-interval '1 day');
do $partner$
declare u uuid:='20000000-0000-4000-8000-000000000022'; r text;
begin
 if txv_sandbox_business.partner_approved_draft(u,'agent') then raise exception 'DEFAULT_ALLOW'; end if;
 if not txv_sandbox_business.submit_partner_application_draft(u,'agent') then raise exception 'SUBMIT_FAILED'; end if;
 if txv_sandbox_business.submit_partner_application_draft(u,'agent') then raise exception 'DUPLICATE_APPLICATION'; end if;
 if txv_sandbox_business.partner_approved_draft(u,'agent') then raise exception 'PENDING_ALLOW'; end if;
 if not txv_sandbox_business.decide_partner_application_draft(u,'agent','approved','ci_approval') then raise exception 'APPROVAL_FAILED'; end if;
 if not txv_sandbox_business.partner_approved_draft(u,'agent') or txv_sandbox_business.partner_approved_draft(u,'seller') then raise exception 'ROLE_ISOLATION'; end if;
 if not txv_sandbox_business.submit_partner_application_draft(u,'seller') then raise exception 'DUAL_APPLICATION_FAILED'; end if;
 if not txv_sandbox_business.decide_partner_application_draft(u,'agent','suspended','ci_suspend') then raise exception 'SUSPEND_FAILED'; end if;
 if txv_sandbox_business.partner_approved_draft(u,'agent') then raise exception 'SUSPENDED_ALLOW'; end if;
 foreach r in array array['anon','authenticated','service_role'] loop
 if has_function_privilege(r,'txv_sandbox_business.decide_partner_application_draft(uuid,text,text,text)','EXECUTE') or has_table_privilege(r,'txv_sandbox_business.partner_applications','UPDATE') then raise exception 'APPROVAL_ACCESS_LEAK'; end if;
 end loop;
end $partner$;
rollback;
