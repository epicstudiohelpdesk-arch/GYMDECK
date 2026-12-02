-- GymDeck Central — Phase D6: Distribution Centre & Secure Campaign Delivery
-- Additive migration extending central_campaign_distributions, adding Ed25519 public key registry,
-- immutable distribution lifecycle events, and narrowly scoped central.distributions.* permissions.

ALTER TABLE central_campaign_distributions
  ADD COLUMN IF NOT EXISTS status varchar(30) NOT NULL DEFAULT 'DRAFT',
  ADD COLUMN IF NOT EXISTS release_track varchar(40),
  ADD COLUMN IF NOT EXISTS environment varchar(20) NOT NULL DEFAULT 'PRODUCTION',
  ADD COLUMN IF NOT EXISTS starts_at timestamptz,
  ADD COLUMN IF NOT EXISTS ends_at timestamptz,
  ADD COLUMN IF NOT EXISTS manifest_version bigint NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS signing_key_id varchar(64),
  ADD COLUMN IF NOT EXISTS created_by_admin_id uuid REFERENCES central_admin_users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS activated_by_admin_id uuid REFERENCES central_admin_users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS activated_at timestamptz,
  ADD COLUMN IF NOT EXISTS paused_by_admin_id uuid REFERENCES central_admin_users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS paused_at timestamptz,
  ADD COLUMN IF NOT EXISTS revoked_by_admin_id uuid REFERENCES central_admin_users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS revoked_at timestamptz,
  ADD COLUMN IF NOT EXISTS revoke_reason text,
  ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT now();

CREATE INDEX IF NOT EXISTS central_campaign_dist_status_idx
  ON central_campaign_distributions (status, application_key, starts_at, ends_at);

CREATE TABLE IF NOT EXISTS central_distribution_signing_keys (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kid varchar(64) NOT NULL UNIQUE,
  algorithm varchar(20) NOT NULL DEFAULT 'Ed25519',
  public_key_pem text NOT NULL,
  status varchar(20) NOT NULL DEFAULT 'ACTIVE',
  valid_from timestamptz NOT NULL DEFAULT now(),
  valid_until timestamptz,
  revoked_at timestamptz,
  created_by_admin_id uuid REFERENCES central_admin_users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS central_distribution_lifecycle_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  distribution_id uuid NOT NULL REFERENCES central_campaign_distributions(id) ON DELETE CASCADE,
  from_status varchar(30),
  to_status varchar(30) NOT NULL,
  actor_admin_id uuid REFERENCES central_admin_users(id) ON DELETE SET NULL,
  actor_email varchar(255),
  actor_role_key varchar(50),
  note text,
  occurred_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS central_dist_lifecycle_dist_idx
  ON central_distribution_lifecycle_events (distribution_id, occurred_at DESC);

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'central_app_rw') THEN
    GRANT SELECT, INSERT ON central_distribution_lifecycle_events TO central_app_rw;
    REVOKE UPDATE, DELETE ON central_distribution_lifecycle_events FROM central_app_rw;
    GRANT SELECT, INSERT, UPDATE ON central_distribution_signing_keys TO central_app_rw;
  END IF;
END $$;

-- Grant narrowly scoped distribution permissions to central_roles
UPDATE central_roles
SET permissions = permissions || '["central.distributions.summary.read","central.distributions.read","central.distributions.create","central.distributions.schedule","central.distributions.activate","central.distributions.pause","central.distributions.revoke","central.distributions.keys.read"]'::jsonb
WHERE role_key = 'SUPER_ADMIN';

UPDATE central_roles
SET permissions = permissions || '["central.distributions.summary.read","central.distributions.read","central.distributions.keys.read"]'::jsonb
WHERE role_key = 'ENGINEERING_ADMIN';

UPDATE central_roles
SET permissions = permissions || '["central.distributions.summary.read","central.distributions.read","central.distributions.create","central.distributions.schedule","central.distributions.activate","central.distributions.pause"]'::jsonb
WHERE role_key = 'MARKETING_ADMIN';

UPDATE central_roles
SET permissions = permissions || '["central.distributions.summary.read","central.distributions.read"]'::jsonb
WHERE role_key = 'CUSTOMER_OPERATIONS';

UPDATE central_roles
SET permissions = permissions || '["central.distributions.summary.read"]'::jsonb
WHERE role_key = 'ANALYST';
