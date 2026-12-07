-- Apply only after isolated-demo-bootstrap.sql and isolated-demo-payment.sql.
-- Include in the same outer transaction as both scripts (strip their transaction delimiters).
-- Requires real Supabase Auth; CI must provide a disposable auth.users fixture.
alter table txv_sandbox_business.users
 add constraint txv_isolated_auth_user_fk foreign key(auth_user_id)
 references auth.users(id) on delete restrict;
-- No direct authenticated writes. Identity provisioning remains server-only.
