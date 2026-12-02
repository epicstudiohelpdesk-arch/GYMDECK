-- GymDeck Central — Final Desktop Enrollment Security Closure
-- Adds short-lived, single-use, installation-bound & public-key-fingerprint-bound
-- enrollment tokens to replace shared-secret enrollment.

CREATE TABLE IF NOT EXISTS central_installation_enrollment_tokens (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  installation_id varchar(128) NOT NULL REFERENCES central_installations(installation_id) ON DELETE CASCADE,
  credential_kid varchar(64) NOT NULL,
  public_key_sha256 varchar(64) NOT NULL,
  token_hash varchar(64) NOT NULL UNIQUE,
  issued_by_admin_id uuid REFERENCES central_admin_users(id) ON DELETE SET NULL,
  expires_at timestamptz NOT NULL,
  consumed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS central_enroll_tokens_inst_idx
  ON central_installation_enrollment_tokens (installation_id, expires_at);

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'central_app_rw') THEN
    GRANT SELECT, INSERT, UPDATE ON central_installation_enrollment_tokens TO central_app_rw;
  END IF;
END $$;
