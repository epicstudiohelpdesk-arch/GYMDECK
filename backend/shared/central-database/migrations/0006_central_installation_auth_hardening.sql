-- GymDeck Central — Phase D6.1: Installation Authentication & Manifest Protocol Hardening
-- Adds per-installation Ed25519 public-key credential binding, key rotation/revocation,
-- and replay-protection nonce tracking.

CREATE TABLE IF NOT EXISTS central_installation_credentials (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  installation_id varchar(128) NOT NULL REFERENCES central_installations(installation_id) ON DELETE CASCADE,
  credential_kid varchar(64) NOT NULL,
  public_key_pem text NOT NULL,
  status varchar(20) NOT NULL DEFAULT 'ACTIVE', -- ACTIVE | ROTATED | REVOKED
  enrolled_at timestamptz NOT NULL DEFAULT now(),
  revoked_at timestamptz,
  UNIQUE (installation_id, credential_kid)
);

CREATE INDEX IF NOT EXISTS central_inst_creds_lookup_idx
  ON central_installation_credentials (installation_id, status);

CREATE TABLE IF NOT EXISTS central_installation_request_nonces (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  installation_id varchar(128) NOT NULL,
  nonce varchar(128) NOT NULL,
  expires_at timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (installation_id, nonce)
);

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'central_app_rw') THEN
    GRANT SELECT, INSERT, UPDATE ON central_installation_credentials TO central_app_rw;
    GRANT SELECT, INSERT, DELETE ON central_installation_request_nonces TO central_app_rw;
  END IF;
END $$;
