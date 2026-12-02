-- ============================================================================
-- GymDeck Central — Phase C.2 Security Hardening Migration
-- (0001_central_security_hardening.sql)
--
-- 1. Adds statement-level BEFORE TRUNCATE trigger on central_audit_logs (C1-04)
-- 2. Adds central_admin_mfa_challenges for atomic single-use MFA challenges (C1-06)
-- 3. Applies least-privilege runtime role grants for central_app_rw when present (C1-04)
-- ============================================================================

-- 1. Statement-level TRUNCATE protection on central_audit_logs
DROP TRIGGER IF EXISTS trg_prevent_central_audit_truncate ON central_audit_logs;
CREATE TRIGGER trg_prevent_central_audit_truncate
  BEFORE TRUNCATE ON central_audit_logs
  FOR EACH STATEMENT
  EXECUTE FUNCTION prevent_central_audit_mutation();

-- 2. Persistent single-use MFA challenge tracking
CREATE TABLE IF NOT EXISTS central_admin_mfa_challenges (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  jti VARCHAR(64) NOT NULL,
  admin_user_id UUID NOT NULL REFERENCES central_admin_users(id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL,
  consumed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS central_admin_mfa_challenges_jti_uidx
  ON central_admin_mfa_challenges (jti);
CREATE INDEX IF NOT EXISTS central_admin_mfa_challenges_user_idx
  ON central_admin_mfa_challenges (admin_user_id);
CREATE INDEX IF NOT EXISTS central_admin_mfa_challenges_expires_idx
  ON central_admin_mfa_challenges (expires_at);

-- 3. Least-privilege runtime role scoping (when central_app_rw role exists)
-- Architecture:
--   - central_migrator: owns Central schema objects and runs central:db:migrate
--   - central_app_rw: runtime API role; SELECT/INSERT only on central_audit_logs
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'central_app_rw') THEN
    REVOKE CREATE ON SCHEMA public FROM PUBLIC;
    REVOKE CREATE ON SCHEMA public FROM central_app_rw;
    GRANT USAGE ON SCHEMA public TO central_app_rw;

    REVOKE ALL ON ALL TABLES IN SCHEMA public FROM central_app_rw;
    GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO central_app_rw;

    -- Audit logs: append-only (SELECT + INSERT only; no UPDATE/DELETE/TRUNCATE)
    REVOKE UPDATE, DELETE, TRUNCATE ON TABLE central_audit_logs FROM central_app_rw;
    GRANT SELECT, INSERT ON TABLE central_audit_logs TO central_app_rw;

    -- Migration tracking table: read-only to runtime API role if present
    IF EXISTS (
      SELECT 1 FROM information_schema.tables
      WHERE table_schema = 'public' AND table_name = 'gymdeck_central_schema_migrations'
    ) THEN
      REVOKE INSERT, UPDATE, DELETE, TRUNCATE ON TABLE gymdeck_central_schema_migrations FROM central_app_rw;
      GRANT SELECT ON TABLE gymdeck_central_schema_migrations TO central_app_rw;
    END IF;

    GRANT USAGE, SELECT ON ALL SEQUENCES IN SCHEMA public TO central_app_rw;
  END IF;
END
$$;
