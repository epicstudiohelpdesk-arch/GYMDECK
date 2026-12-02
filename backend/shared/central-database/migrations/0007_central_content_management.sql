-- GymDeck Central — Phase D7: Content Management
-- Adds centrally authored structured content items, immutable content versions,
-- immutable lifecycle events, and narrowly scoped central.content.* RBAC permissions.

CREATE TABLE IF NOT EXISTS central_content_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  content_key varchar(100) NOT NULL UNIQUE,
  title varchar(200) NOT NULL,
  summary text,
  category varchar(40) NOT NULL, -- ANNOUNCEMENT | PRODUCT_UPDATE | FEATURE_UPDATE | MAINTENANCE_NOTICE | SERVICE_NOTICE | HELP_ARTICLE | EDUCATIONAL_CONTENT | NEWS
  status varchar(30) NOT NULL DEFAULT 'DRAFT', -- DRAFT | PENDING_REVIEW | APPROVED | SCHEDULED | PUBLISHED | PAUSED | EXPIRED | REJECTED | ARCHIVED
  locale varchar(16) NOT NULL DEFAULT 'en-IN',
  current_version integer NOT NULL DEFAULT 1,
  body_blocks jsonb NOT NULL DEFAULT '[]'::jsonb,
  target_applications jsonb NOT NULL DEFAULT '[]'::jsonb,
  target_platforms jsonb NOT NULL DEFAULT '[]'::jsonb,
  min_app_version varchar(40),
  max_app_version varchar(40),
  release_track varchar(40),
  starts_at timestamptz,
  ends_at timestamptz,
  created_by_admin_id uuid REFERENCES central_admin_users(id) ON DELETE SET NULL,
  reviewed_by_admin_id uuid REFERENCES central_admin_users(id) ON DELETE SET NULL,
  reviewed_at timestamptz,
  approved_by_admin_id uuid REFERENCES central_admin_users(id) ON DELETE SET NULL,
  approved_at timestamptz,
  published_by_admin_id uuid REFERENCES central_admin_users(id) ON DELETE SET NULL,
  published_at timestamptz,
  paused_by_admin_id uuid REFERENCES central_admin_users(id) ON DELETE SET NULL,
  paused_at timestamptz,
  archived_by_admin_id uuid REFERENCES central_admin_users(id) ON DELETE SET NULL,
  archived_at timestamptz,
  rejection_reason text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS central_content_items_status_cat_idx
  ON central_content_items (status, category, locale);

CREATE TABLE IF NOT EXISTS central_content_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  content_item_id uuid NOT NULL REFERENCES central_content_items(id) ON DELETE CASCADE,
  version_number integer NOT NULL,
  title varchar(200) NOT NULL,
  summary text,
  body_blocks jsonb NOT NULL DEFAULT '[]'::jsonb,
  actor_admin_id uuid REFERENCES central_admin_users(id) ON DELETE SET NULL,
  actor_email varchar(255),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (content_item_id, version_number)
);

CREATE TABLE IF NOT EXISTS central_content_lifecycle_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  content_item_id uuid NOT NULL REFERENCES central_content_items(id) ON DELETE CASCADE,
  from_status varchar(30),
  to_status varchar(30) NOT NULL,
  actor_admin_id uuid REFERENCES central_admin_users(id) ON DELETE SET NULL,
  actor_email varchar(255),
  actor_role_key varchar(50),
  note text,
  occurred_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS central_content_lifecycle_item_idx
  ON central_content_lifecycle_events (content_item_id, occurred_at DESC);

DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'central_app_rw') THEN
    GRANT SELECT, INSERT, UPDATE ON central_content_items TO central_app_rw;
    GRANT SELECT, INSERT ON central_content_versions TO central_app_rw;
    REVOKE UPDATE, DELETE ON central_content_versions FROM central_app_rw;
    GRANT SELECT, INSERT ON central_content_lifecycle_events TO central_app_rw;
    REVOKE UPDATE, DELETE ON central_content_lifecycle_events FROM central_app_rw;
  END IF;
END $$;

UPDATE central_roles
SET permissions = permissions || '["central.content.summary.read","central.content.read","central.content.create","central.content.update","central.content.submit","central.content.approve","central.content.publish","central.content.pause","central.content.archive"]'::jsonb
WHERE role_key = 'SUPER_ADMIN';

UPDATE central_roles
SET permissions = permissions || '["central.content.summary.read","central.content.read","central.content.create","central.content.update","central.content.submit","central.content.pause"]'::jsonb
WHERE role_key = 'MARKETING_ADMIN';

UPDATE central_roles
SET permissions = permissions || '["central.content.summary.read","central.content.read","central.content.create","central.content.update","central.content.submit"]'::jsonb
WHERE role_key IN ('CUSTOMER_OPERATIONS', 'ENGINEERING_ADMIN');

UPDATE central_roles
SET permissions = permissions || '["central.content.summary.read"]'::jsonb
WHERE role_key = 'ANALYST';
