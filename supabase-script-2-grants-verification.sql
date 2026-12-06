-- Script 2: Verify RLS/policies and grant any missing permissions after migrations
-- Execute this AFTER all Prisma migrations have been applied (prisma migrate deploy)
-- and AFTER Script 1 has created the accessloop_app role.
-- Idempotent; safe to re-run.

-- Expected application tables (device_categories excluded - global reference data, no RLS)
-- This list is the source of truth for all verification steps below.
DO $$
DECLARE
  v_expected_tables CONSTANT text[] := ARRAY[
    'users', 'user_credentials', 'refresh_tokens', 'consent_records',
    'organisations', 'organisation_members', 'assistive_devices',
    'device_requests', 'loans', 'device_inspections', 'audit_logs',
    'idempotency_keys', 'maintenance_records', 'service_providers',
    'organisation_invitations', 'audit_verification_cursors',
    'audit_verification_state', 'chain_head_export_state'
  ];
  v_missing_tables text[] := '{}';
  v_tbl text;
BEGIN
  FOREACH v_tbl IN ARRAY v_expected_tables
  LOOP
    IF NOT EXISTS (
      SELECT 1 FROM pg_tables
      WHERE schemaname = 'public' AND tablename = v_tbl
    ) THEN
      v_missing_tables := v_missing_tables || v_tbl;
    END IF;
  END LOOP;

  IF COALESCE(cardinality(v_missing_tables), 0) > 0 THEN
    RAISE EXCEPTION 'MISSING TABLES: %', array_to_string(v_missing_tables, ', ');
  ELSE
    RAISE NOTICE 'All expected tables exist';
  END IF;
END $$;

-- 1. Verify RLS is enabled on all expected application tables
DO $$
DECLARE
  v_expected_tables CONSTANT text[] := ARRAY[
    'users', 'user_credentials', 'refresh_tokens', 'consent_records',
    'organisations', 'organisation_members', 'assistive_devices',
    'device_requests', 'loans', 'device_inspections', 'audit_logs',
    'idempotency_keys', 'maintenance_records', 'service_providers',
    'organisation_invitations', 'audit_verification_cursors',
    'audit_verification_state', 'chain_head_export_state'
  ];
  v_missing_rls text[] := '{}';
  v_tbl text;
BEGIN
  FOREACH v_tbl IN ARRAY v_expected_tables
  LOOP
    IF NOT EXISTS (
      SELECT 1 FROM pg_class c
      JOIN pg_namespace n ON n.oid = c.relnamespace
      WHERE c.relname = v_tbl AND n.nspname = 'public' AND c.relrowsecurity
    ) THEN
      v_missing_rls := v_missing_rls || v_tbl;
    END IF;
  END LOOP;

  IF COALESCE(cardinality(v_missing_rls), 0) > 0 THEN
    RAISE EXCEPTION 'RLS NOT ENABLED on tables: %', array_to_string(v_missing_rls, ', ');
  ELSE
    RAISE NOTICE 'RLS enabled on all expected tables';
  END IF;
END $$;

-- 2. Verify at least one policy exists on each RLS-enabled table
DO $$
DECLARE
  v_expected_tables CONSTANT text[] := ARRAY[
    'users', 'user_credentials', 'refresh_tokens', 'consent_records',
    'organisations', 'organisation_members', 'assistive_devices',
    'device_requests', 'loans', 'device_inspections', 'audit_logs',
    'idempotency_keys', 'maintenance_records', 'service_providers',
    'organisation_invitations', 'audit_verification_cursors',
    'audit_verification_state', 'chain_head_export_state'
  ];
  v_no_policy text[] := '{}';
  v_tbl text;
BEGIN
  FOREACH v_tbl IN ARRAY v_expected_tables
  LOOP
    IF NOT EXISTS (
      SELECT 1 FROM pg_policies
      WHERE schemaname = 'public' AND tablename = v_tbl
    ) THEN
      v_no_policy := v_no_policy || v_tbl;
    END IF;
  END LOOP;

  IF COALESCE(cardinality(v_no_policy), 0) > 0 THEN
    RAISE EXCEPTION 'NO POLICIES on tables: %', array_to_string(v_no_policy, ', ');
  ELSE
    RAISE NOTICE 'At least one policy exists on all expected tables';
  END IF;
END $$;

-- 3. Verify exact policy names match migrations (executable)
DO $$
DECLARE
  v_expected_policies CONSTANT text[][] := ARRAY[
    -- init migration
    ARRAY['users', 'users_select'],
    ARRAY['users', 'users_insert'],
    ARRAY['users', 'users_update'],
    ARRAY['user_credentials', 'user_credentials_own'],
    ARRAY['refresh_tokens', 'refresh_tokens_own'],
    ARRAY['idempotency_keys', 'idempotency_keys_own'],
    ARRAY['consent_records', 'consent_records_select'],
    ARRAY['consent_records', 'consent_records_write'],
    ARRAY['consent_records', 'consent_records_update'],
    ARRAY['organisations', 'organisations_select'],
    ARRAY['organisations', 'organisations_insert'],
    ARRAY['organisations', 'organisations_update'],
    ARRAY['organisation_members', 'org_members_select'],
    ARRAY['organisation_members', 'org_members_write'],
    ARRAY['assistive_devices', 'devices_select'],
    ARRAY['assistive_devices', 'devices_write'],
    ARRAY['device_requests', 'requests_select'],
    ARRAY['device_requests', 'requests_insert'],
    ARRAY['device_requests', 'requests_update'],
    ARRAY['loans', 'loans_select'],
    ARRAY['loans', 'loans_write'],
    ARRAY['device_inspections', 'inspections_select'],
    ARRAY['device_inspections', 'inspections_insert'],
    ARRAY['audit_logs', 'audit_select'],
    ARRAY['audit_logs', 'audit_insert'],
    ARRAY['service_providers', 'service_providers_all'],
    ARRAY['maintenance_records', 'maintenance_all'],
    -- step4 migration
    ARRAY['organisation_invitations', 'organisation_invitations_select'],
    ARRAY['organisation_invitations', 'organisation_invitations_insert'],
    ARRAY['organisation_invitations', 'organisation_invitations_update'],
    -- step6_retention_erasure migration
    ARRAY['audit_verification_cursors', 'audit_verification_cursors_system'],
    ARRAY['audit_verification_state', 'audit_verification_state_system'],
    ARRAY['chain_head_export_state', 'chain_head_export_state_system']
  ];
  v_missing_policies text[] := '{}';
  v_pair text[];
BEGIN
  FOREACH v_pair SLICE 1 IN ARRAY v_expected_policies
  LOOP
    IF NOT EXISTS (
      SELECT 1 FROM pg_policies
      WHERE schemaname = 'public'
        AND tablename = v_pair[1]
        AND policyname = v_pair[2]
    ) THEN
      v_missing_policies := v_missing_policies || v_pair[1] || '.' || v_pair[2];
    END IF;
  END LOOP;

  IF COALESCE(cardinality(v_missing_policies), 0) > 0 THEN
    RAISE EXCEPTION 'MISSING POLICIES: %', array_to_string(v_missing_policies, ', ');
  ELSE
    RAISE NOTICE 'All expected policies exist with correct names';
  END IF;
END $$;

-- 4. Grant EXECUTE on context helper functions (not granted by migrations)
--    These are called directly by the application to set/get request context.
GRANT EXECUTE ON FUNCTION public.app_user_id() TO accessloop_app;
GRANT EXECUTE ON FUNCTION public.app_org_id() TO accessloop_app;
GRANT EXECUTE ON FUNCTION public.app_is_admin() TO accessloop_app;

-- 5. Grant EXECUTE on auth_lookup_user_id (already granted in init migration if role existed;
--    this is idempotent and ensures the grant exists even if role was created post-migration)
GRANT EXECUTE ON FUNCTION public.auth_lookup_user_id(text) TO accessloop_app;

-- 6. Grant EXECUTE on audit_verify_chain (already granted in audit_verify migrations if role existed;
--    idempotent catch-up)
GRANT EXECUTE ON FUNCTION public.audit_verify_chain(text, bigint, integer) TO accessloop_app;

-- 7. Ensure sequence grants (only audit_logs_id_seq exists; migrations grant USAGE, SELECT ON ALL SEQUENCES)
--    This is a no-op if already granted, but ensures coverage if role created post-migration.
GRANT USAGE, SELECT ON SEQUENCE public.audit_logs_id_seq TO accessloop_app;

-- 8. Verify table grants match migration intent (SELECT, INSERT, UPDATE, DELETE minus revocations)
--    Migrations grant broad then revoke specific. We verify the net result.
--    This query shows the effective privileges for debugging; it does not alter anything.
--    Run manually to inspect: \d+ in psql or query information_schema.table_privileges.

-- 9. Comprehensive verification query (run after all grants above)
--    Checks all required conditions from the review request.
--    Note: _prisma_migrations privilege check only runs if the table exists.
SELECT
  -- Role properties
  r.rolname,
  r.rolsuper        AS is_superuser,              -- expected: false
  r.rolbypassrls    AS bypasses_rls,             -- expected: false
  r.rolcreatedb     AS can_create_db,            -- expected: false
  r.rolcreaterole   AS can_create_role,          -- expected: false
  r.rolcanlogin     AS can_login,                -- expected: true (LOGIN)
  -- Owns no tables in public
  NOT EXISTS (
    SELECT 1 FROM pg_class c
    JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE c.relowner = r.oid AND n.nspname = 'public' AND c.relkind = 'r'
  ) AS owns_no_public_tables,
  -- CONNECT on postgres database
  has_database_privilege(r.rolname, 'postgres', 'CONNECT') AS has_connect_on_postgres,
  -- USAGE on public schema
  has_schema_privilege(r.rolname, 'public', 'USAGE') AS has_schema_usage,
  -- Required application privileges (net after migration revocations)
  -- These are the effective grants the app needs:
  has_table_privilege(r.rolname, 'public.users', 'SELECT')                        AS users_select,
  has_table_privilege(r.rolname, 'public.users', 'INSERT')                        AS users_insert,
  has_table_privilege(r.rolname, 'public.users', 'UPDATE')                        AS users_update,
  has_table_privilege(r.rolname, 'public.user_credentials', 'SELECT')             AS user_credentials_select,
  has_table_privilege(r.rolname, 'public.user_credentials', 'INSERT')             AS user_credentials_insert,
  has_table_privilege(r.rolname, 'public.user_credentials', 'UPDATE')             AS user_credentials_update,
  has_table_privilege(r.rolname, 'public.refresh_tokens', 'SELECT')               AS refresh_tokens_select,
  has_table_privilege(r.rolname, 'public.refresh_tokens', 'INSERT')               AS refresh_tokens_insert,
  has_table_privilege(r.rolname, 'public.refresh_tokens', 'UPDATE')               AS refresh_tokens_update,
  has_table_privilege(r.rolname, 'public.consent_records', 'SELECT')              AS consent_records_select,
  has_table_privilege(r.rolname, 'public.consent_records', 'INSERT')              AS consent_records_insert,
  has_table_privilege(r.rolname, 'public.consent_records', 'UPDATE')              AS consent_records_update,
  has_table_privilege(r.rolname, 'public.organisations', 'SELECT')                AS organisations_select,
  has_table_privilege(r.rolname, 'public.organisations', 'INSERT')                AS organisations_insert,
  has_table_privilege(r.rolname, 'public.organisations', 'UPDATE')                AS organisations_update,
  has_table_privilege(r.rolname, 'public.organisation_members', 'SELECT')         AS org_members_select,
  has_table_privilege(r.rolname, 'public.organisation_members', 'INSERT')         AS org_members_insert,
  has_table_privilege(r.rolname, 'public.organisation_members', 'UPDATE')         AS org_members_update,
  has_table_privilege(r.rolname, 'public.assistive_devices', 'SELECT')            AS devices_select,
  has_table_privilege(r.rolname, 'public.assistive_devices', 'INSERT')            AS devices_insert,
  has_table_privilege(r.rolname, 'public.assistive_devices', 'UPDATE')            AS devices_update,
  has_table_privilege(r.rolname, 'public.device_requests', 'SELECT')              AS requests_select,
  has_table_privilege(r.rolname, 'public.device_requests', 'INSERT')              AS requests_insert,
  has_table_privilege(r.rolname, 'public.device_requests', 'UPDATE')              AS requests_update,
  has_table_privilege(r.rolname, 'public.loans', 'SELECT')                        AS loans_select,
  has_table_privilege(r.rolname, 'public.loans', 'INSERT')                        AS loans_insert,
  has_table_privilege(r.rolname, 'public.loans', 'UPDATE')                        AS loans_update,
  has_table_privilege(r.rolname, 'public.device_inspections', 'SELECT')           AS inspections_select,
  has_table_privilege(r.rolname, 'public.device_inspections', 'INSERT')           AS inspections_insert,
  -- audit_logs: SELECT, INSERT only (UPDATE, DELETE, TRUNCATE revoked)
  has_table_privilege(r.rolname, 'public.audit_logs', 'SELECT')                   AS audit_logs_select,
  has_table_privilege(r.rolname, 'public.audit_logs', 'INSERT')                   AS audit_logs_insert,
  NOT has_table_privilege(r.rolname, 'public.audit_logs', 'UPDATE')               AS audit_logs_no_update,
  NOT has_table_privilege(r.rolname, 'public.audit_logs', 'DELETE')               AS audit_logs_no_delete,
  -- idempotency_keys: full CRUD
  has_table_privilege(r.rolname, 'public.idempotency_keys', 'SELECT')             AS idempotency_select,
  has_table_privilege(r.rolname, 'public.idempotency_keys', 'INSERT')             AS idempotency_insert,
  has_table_privilege(r.rolname, 'public.idempotency_keys', 'UPDATE')             AS idempotency_update,
  has_table_privilege(r.rolname, 'public.idempotency_keys', 'DELETE')             AS idempotency_delete,
  -- service_providers: full CRUD (Phase 2)
  has_table_privilege(r.rolname, 'public.service_providers', 'SELECT')            AS providers_select,
  has_table_privilege(r.rolname, 'public.service_providers', 'INSERT')            AS providers_insert,
  has_table_privilege(r.rolname, 'public.service_providers', 'UPDATE')            AS providers_update,
  has_table_privilege(r.rolname, 'public.service_providers', 'DELETE')            AS providers_delete,
  -- maintenance_records: SELECT, INSERT, UPDATE (DELETE revoked)
  has_table_privilege(r.rolname, 'public.maintenance_records', 'SELECT')          AS maintenance_select,
  has_table_privilege(r.rolname, 'public.maintenance_records', 'INSERT')          AS maintenance_insert,
  has_table_privilege(r.rolname, 'public.maintenance_records', 'UPDATE')          AS maintenance_update,
  NOT has_table_privilege(r.rolname, 'public.maintenance_records', 'DELETE')      AS maintenance_no_delete,
  -- device_categories: SELECT only (INSERT, UPDATE revoked)
  has_table_privilege(r.rolname, 'public.device_categories', 'SELECT')            AS categories_select,
  NOT has_table_privilege(r.rolname, 'public.device_categories', 'INSERT')        AS categories_no_insert,
  NOT has_table_privilege(r.rolname, 'public.device_categories', 'UPDATE')        AS categories_no_update,
  -- organisation_invitations: SELECT, INSERT, UPDATE(accepted_at, revoked_at) ONLY
  has_table_privilege(r.rolname, 'public.organisation_invitations', 'SELECT')     AS invitations_select,
  has_table_privilege(r.rolname, 'public.organisation_invitations', 'INSERT')     AS invitations_insert,
  has_column_privilege(r.rolname, 'public.organisation_invitations', 'accepted_at', 'UPDATE') AS invitations_upd_accepted,
  has_column_privilege(r.rolname, 'public.organisation_invitations', 'revoked_at', 'UPDATE')   AS invitations_upd_revoked,
  NOT has_column_privilege(r.rolname, 'public.organisation_invitations', 'role', 'UPDATE')     AS invitations_no_upd_role,
  NOT has_column_privilege(r.rolname, 'public.organisation_invitations', 'token_hash', 'UPDATE') AS invitations_no_upd_token,
  -- audit verification tables: SELECT, INSERT, UPDATE
  has_table_privilege(r.rolname, 'public.audit_verification_cursors', 'SELECT')   AS avc_select,
  has_table_privilege(r.rolname, 'public.audit_verification_cursors', 'INSERT')   AS avc_insert,
  has_table_privilege(r.rolname, 'public.audit_verification_cursors', 'UPDATE')   AS avc_update,
  has_table_privilege(r.rolname, 'public.audit_verification_state', 'SELECT')     AS avs_select,
  has_table_privilege(r.rolname, 'public.audit_verification_state', 'INSERT')     AS avs_insert,
  has_table_privilege(r.rolname, 'public.audit_verification_state', 'UPDATE')     AS avs_update,
  has_table_privilege(r.rolname, 'public.chain_head_export_state', 'SELECT')      AS ches_select,
  has_table_privilege(r.rolname, 'public.chain_head_export_state', 'INSERT')      AS ches_insert,
  has_table_privilege(r.rolname, 'public.chain_head_export_state', 'UPDATE')      AS ches_update,
  -- Function EXECUTE grants
  has_function_privilege(r.rolname, 'public.app_user_id()', 'EXECUTE')            AS fn_app_user_id,
  has_function_privilege(r.rolname, 'public.app_org_id()', 'EXECUTE')             AS fn_app_org_id,
  has_function_privilege(r.rolname, 'public.app_is_admin()', 'EXECUTE')           AS fn_app_is_admin,
  has_function_privilege(r.rolname, 'public.auth_lookup_user_id(text)', 'EXECUTE') AS fn_auth_lookup,
  has_function_privilege(r.rolname, 'public.audit_verify_chain(text,bigint,integer)', 'EXECUTE') AS fn_audit_verify,
  -- Sequence grant
  has_sequence_privilege(r.rolname, 'public.audit_logs_id_seq', 'USAGE')          AS seq_audit_logs_usage,
  has_sequence_privilege(r.rolname, 'public.audit_logs_id_seq', 'SELECT')         AS seq_audit_logs_select,
  -- _prisma_migrations: NO privileges (only check if table exists)
  CASE
    WHEN EXISTS (SELECT 1 FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE c.relname = '_prisma_migrations' AND n.nspname = 'public')
    THEN NOT has_table_privilege(r.rolname, 'public._prisma_migrations', 'SELECT')
    ELSE true
  END AS prisma_migrations_no_access
FROM pg_roles r
WHERE r.rolname = 'accessloop_app';

-- 10. Supabase SQL Editor role (postgres) has CREATEROLE permission.
--     Do NOT describe it as a PostgreSQL superuser (rolsuper = false for the postgres role).
--     The postgres role can create roles but is not a superuser.

-- 11. Confirmation: Script 2 does NOT grant broad UPDATE or DELETE on organisation_invitations
--     (only column-level UPDATE on accepted_at, revoked_at per step4 migration).
--     It does NOT grant UPDATE/DELETE on audit_logs, device_inspections, or other protected tables.
--     All revocations from init migration remain in effect.

-- 12. If any verification above returns false for a required privilege,
--     re-run the specific GRANT statements from the migration DO blocks,
--     or run this script again (it is idempotent).
--     For missing table grants on tables created after the initial migration's
--     GRANT ALL ON ALL TABLES, the migrations explicitly grant (see step4, retention_erasure).
--     This script's GRANTs in sections 4-7 catch any gaps if the role was created post-migration.

-- 13. Supabase transaction-pooler connection string reminder:
--     DATABASE_URL="postgresql://accessloop_app.<PROJECT_REF>:<PASSWORD>@<HOST>:6543/postgres?pgbouncer=true&connection_limit=1"
--     Use port 6543 (transaction pooler), not 5432 (session pooler).
--     The username MUST include the project reference suffix.