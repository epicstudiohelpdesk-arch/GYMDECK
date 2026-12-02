-- GymDeck Central — Phase D5: Advertisement Studio
-- Additive migration extending central_ad_campaigns, adding immutable lifecycle events,
-- and seeding narrowly scoped central.campaigns.* RBAC permissions.

ALTER TABLE central_ad_campaigns
  ADD COLUMN IF NOT EXISTS description text,
  ADD COLUMN IF NOT EXISTS objective varchar(120),
  ADD COLUMN IF NOT EXISTS campaign_type varchar(60) NOT NULL DEFAULT 'PROMOTIONAL',
  ADD COLUMN IF NOT EXISTS timezone varchar(64) NOT NULL DEFAULT 'UTC',
  ADD COLUMN IF NOT EXISTS release_track varchar(40),
  ADD COLUMN IF NOT EXISTS frequency_cap jsonb NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS consent_purpose varchar(64) NOT NULL DEFAULT 'GYMDECK_PROMOTIONAL',
  ADD COLUMN IF NOT EXISTS submitted_by_admin_id uuid REFERENCES central_admin_users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS submitted_at timestamptz,
  ADD COLUMN IF NOT EXISTS reviewed_by_admin_id uuid REFERENCES central_admin_users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS reviewed_at timestamptz,
  ADD COLUMN IF NOT EXISTS approved_by_admin_id uuid REFERENCES central_admin_users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS approved_at timestamptz,
  ADD COLUMN IF NOT EXISTS published_by_admin_id uuid REFERENCES central_admin_users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS published_at timestamptz,
  ADD COLUMN IF NOT EXISTS paused_by_admin_id uuid REFERENCES central_admin_users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS paused_at timestamptz,
  ADD COLUMN IF NOT EXISTS archived_by_admin_id uuid REFERENCES central_admin_users(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS archived_at timestamptz,
  ADD COLUMN IF NOT EXISTS rejection_reason text,
  ADD COLUMN IF NOT EXISTS asset_metadata jsonb NOT NULL DEFAULT '{}'::jsonb;

CREATE TABLE IF NOT EXISTS central_campaign_lifecycle_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id uuid NOT NULL REFERENCES central_ad_campaigns(id) ON DELETE CASCADE,
  from_status varchar(30),
  to_status varchar(30) NOT NULL,
  actor_admin_id uuid REFERENCES central_admin_users(id) ON DELETE SET NULL,
  actor_email varchar(255),
  actor_role_key varchar(50),
  note text,
  occurred_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS central_campaign_lifecycle_campaign_idx
  ON central_campaign_lifecycle_events (campaign_id, occurred_at DESC);

-- Enforce append-only immutability for runtime role if it exists
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'central_app_rw') THEN
    GRANT SELECT, INSERT ON central_campaign_lifecycle_events TO central_app_rw;
    REVOKE UPDATE, DELETE ON central_campaign_lifecycle_events FROM central_app_rw;
  END IF;
END $$;

-- Grant narrowly scoped campaign permissions to central_roles
UPDATE central_roles
SET permissions = permissions || '["central.campaigns.summary.read","central.campaigns.read","central.campaigns.create","central.campaigns.update","central.campaigns.submit","central.campaigns.approve","central.campaigns.publish","central.campaigns.pause","central.campaigns.archive"]'::jsonb
WHERE role_key = 'SUPER_ADMIN';

UPDATE central_roles
SET permissions = permissions || '["central.campaigns.summary.read","central.campaigns.read","central.campaigns.create","central.campaigns.update","central.campaigns.submit","central.campaigns.pause"]'::jsonb
WHERE role_key = 'MARKETING_ADMIN';

UPDATE central_roles
SET permissions = permissions || '["central.campaigns.summary.read","central.campaigns.read"]'::jsonb
WHERE role_key IN ('CUSTOMER_OPERATIONS', 'ENGINEERING_ADMIN');

UPDATE central_roles
SET permissions = permissions || '["central.campaigns.summary.read"]'::jsonb
WHERE role_key = 'ANALYST';
