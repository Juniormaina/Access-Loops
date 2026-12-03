ALTER TABLE loans ADD COLUMN due_soon_reminder_at timestamptz(3);
ALTER TABLE loans ADD COLUMN overdue_reminder_at timestamptz(3);
CREATE INDEX loans_reminder_due_idx ON loans (due_at) WHERE status = 'ACTIVE';

CREATE TABLE audit_verification_cursors (
  chain_key text PRIMARY KEY,
  next_seq bigint NOT NULL DEFAULT 1 CHECK (next_seq > 0),
  checked_at timestamptz(3) NOT NULL DEFAULT clock_timestamp()
);
CREATE TABLE audit_verification_state (
  singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
  last_chain_key text NOT NULL DEFAULT ''
);
INSERT INTO audit_verification_state(singleton, last_chain_key) VALUES (true, '');
CREATE TABLE chain_head_export_state (
  singleton boolean PRIMARY KEY DEFAULT true CHECK (singleton),
  last_chain_key text NOT NULL DEFAULT ''
);
INSERT INTO chain_head_export_state(singleton, last_chain_key) VALUES (true, '');
ALTER TABLE audit_verification_cursors ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_verification_state ENABLE ROW LEVEL SECURITY;
ALTER TABLE chain_head_export_state ENABLE ROW LEVEL SECURITY;
CREATE POLICY audit_verification_cursors_system ON audit_verification_cursors FOR ALL USING (app_is_admin()) WITH CHECK (app_is_admin());
CREATE POLICY audit_verification_state_system ON audit_verification_state FOR ALL USING (app_is_admin()) WITH CHECK (app_is_admin());
CREATE POLICY chain_head_export_state_system ON chain_head_export_state FOR ALL USING (app_is_admin()) WITH CHECK (app_is_admin());
GRANT SELECT, INSERT, UPDATE ON audit_verification_cursors, audit_verification_state, chain_head_export_state TO accessloop_app;

-- Controlled erasure capability. The app role cannot connect through this role.
DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'accessloop_erasure') THEN
    CREATE ROLE accessloop_erasure NOLOGIN NOSUPERUSER NOBYPASSRLS;
  END IF;
END $$;
GRANT USAGE ON SCHEMA public TO accessloop_erasure;

CREATE OR REPLACE FUNCTION public.erase_user_controlled(p_user_id uuid, p_argon2_hash text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = pg_catalog, public AS $$
BEGIN
  IF p_user_id IS NULL OR p_argon2_hash !~ '^\$argon2id\$' OR length(p_argon2_hash) > 512 THEN
    RAISE EXCEPTION 'invalid controlled erasure request' USING ERRCODE = '22023';
  END IF;
  UPDATE public.users SET email = 'erased+' || p_user_id::text || '@erased.invalid', full_name = 'Deleted account', platform_role = 'USER', status = 'SUSPENDED', deleted_at = COALESCE(deleted_at, clock_timestamp()), updated_at = clock_timestamp() WHERE id = p_user_id;
  IF NOT FOUND THEN RETURN; END IF;
  UPDATE public.user_credentials SET password_hash = p_argon2_hash, failed_login_count = 0, locked_until = NULL, mfa_secret_enc = NULL, mfa_enabled_at = NULL WHERE user_id = p_user_id;
  UPDATE public.refresh_tokens SET revoked_at = COALESCE(revoked_at, clock_timestamp()) WHERE user_id = p_user_id AND revoked_at IS NULL;
  INSERT INTO public.audit_logs (chain_key, actor_user_id, action, entity_type, entity_id, metadata)
  VALUES ('platform', NULL, 'user.erased_controlled', 'user', p_user_id::text, '{"eventType":"user.erased"}'::jsonb);
END $$;
REVOKE ALL ON FUNCTION public.erase_user_controlled(uuid, text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.erase_user_controlled(uuid, text) TO accessloop_erasure;

-- Rollback: DROP FUNCTION public.erase_user_controlled(uuid,text); DROP ROLE accessloop_erasure;
-- ALTER TABLE loans DROP COLUMN due_soon_reminder_at, DROP COLUMN overdue_reminder_at;
-- Dropping these fields is safe only after reminder delivery is disabled.
-- DROP TABLE audit_verification_cursors, audit_verification_state;
-- DROP TABLE chain_head_export_state;
