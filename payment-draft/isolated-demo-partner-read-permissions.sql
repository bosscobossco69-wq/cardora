-- Isolated sandbox only. Apply after partner applications schema.
-- No approval, submission, or mutation privileges are granted.
begin;
grant select (user_id,kind,status) on txv_sandbox_business.partner_applications to service_role;
grant execute on function txv_sandbox_business.partner_approved_draft(uuid,text) to service_role;
commit;
