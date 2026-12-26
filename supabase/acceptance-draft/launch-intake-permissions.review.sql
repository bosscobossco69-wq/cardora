-- REVIEW DRAFT ONLY. Do not execute against production.
-- Target: fdkfquvzbswxocyrhduk. Existing RLS must remain enabled.
-- Intake only: accepted is not seller/agent activation or KYC approval.
BEGIN;
DO $$ BEGIN
 IF NOT EXISTS (SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE n.nspname='public' AND c.relname='cardora_launch_applications' AND c.relrowsecurity) THEN RAISE EXCEPTION 'RLS_REQUIRED'; END IF;
 IF (SELECT count(*) FROM pg_policies WHERE schemaname='public' AND tablename='cardora_launch_applications' AND policyname IN ('launch_own_submit','launch_own_read','launch_admin_read','launch_admin_decide')) <> 4 THEN RAISE EXCEPTION 'POLICY_REVIEW_REQUIRED'; END IF;
END $$;
-- Owner, status and timestamps must be supplied by existing database defaults.
GRANT INSERT (kind,name,region,contact,categories,details,consent_version) ON public.cardora_launch_applications TO authenticated;
-- Do not enable admin UPDATE until audit trigger and KYC separation are tested.
-- No grant to anon, no DELETE, no role activation, no payment.
ROLLBACK;
-- Intentionally rollback-only. Requires isolated database tests and explicit release approval.
