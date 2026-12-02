-- ============================================================================
-- GymDeck Central — Foundation Migration (0000_central_foundation.sql)
-- Dedicated PostgreSQL Schema for Internal Control Plane Operations
-- Strictly isolated from gym-tenant database schemas.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- ============================================================================
-- 1. INTERNAL RBAC, ADMIN USERS, SESSIONS, REFRESH TOKENS & MFA
-- ============================================================================

CREATE TABLE IF NOT EXISTS central_roles (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  role_key VARCHAR(50) NOT NULL,
  display_name VARCHAR(100) NOT NULL,
  description TEXT NOT NULL,
  permissions JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_system_role BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS central_roles_role_key_uidx ON central_roles (role_key);

CREATE TABLE IF NOT EXISTS central_admin_users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email VARCHAR(255) NOT NULL,
  full_name VARCHAR(150) NOT NULL,
  password_hash TEXT NOT NULL,
  role_key VARCHAR(50) NOT NULL,
  permission_overrides JSONB NOT NULL DEFAULT '[]'::jsonb,
  status VARCHAR(30) NOT NULL DEFAULT 'ACTIVE',
  department VARCHAR(100),
  mfa_enabled BOOLEAN NOT NULL DEFAULT false,
  mfa_secret_encrypted TEXT,
  mfa_pending_secret_encrypted TEXT,
  mfa_last_used_step INTEGER,
  mfa_enforced_at TIMESTAMPTZ,
  failed_login_count INTEGER NOT NULL DEFAULT 0,
  locked_until TIMESTAMPTZ,
  last_login_at TIMESTAMPTZ,
  last_login_ip VARCHAR(64),
  created_by_admin_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS central_admin_users_email_uidx ON central_admin_users (email);
CREATE INDEX IF NOT EXISTS central_admin_users_role_idx ON central_admin_users (role_key);
CREATE INDEX IF NOT EXISTS central_admin_users_status_idx ON central_admin_users (status);

CREATE TABLE IF NOT EXISTS central_admin_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_user_id UUID NOT NULL REFERENCES central_admin_users(id) ON DELETE CASCADE,
  csrf_token_hash TEXT NOT NULL,
  user_agent TEXT,
  ip_address VARCHAR(64),
  mfa_verified_at TIMESTAMPTZ,
  expires_at TIMESTAMPTZ NOT NULL,
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  revoked_at TIMESTAMPTZ,
  revoke_reason VARCHAR(100),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS central_admin_sessions_user_idx ON central_admin_sessions (admin_user_id);
CREATE INDEX IF NOT EXISTS central_admin_sessions_expires_idx ON central_admin_sessions (expires_at);

CREATE TABLE IF NOT EXISTS central_admin_refresh_tokens (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id UUID NOT NULL REFERENCES central_admin_sessions(id) ON DELETE CASCADE,
  admin_user_id UUID NOT NULL REFERENCES central_admin_users(id) ON DELETE CASCADE,
  token_family_id UUID NOT NULL,
  token_hash TEXT NOT NULL,
  replaced_by_token_id UUID,
  expires_at TIMESTAMPTZ NOT NULL,
  used_at TIMESTAMPTZ,
  revoked_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS central_admin_refresh_tokens_hash_uidx ON central_admin_refresh_tokens (token_hash);
CREATE INDEX IF NOT EXISTS central_admin_refresh_tokens_family_idx ON central_admin_refresh_tokens (token_family_id);
CREATE INDEX IF NOT EXISTS central_admin_refresh_tokens_session_idx ON central_admin_refresh_tokens (session_id);

CREATE TABLE IF NOT EXISTS central_admin_mfa_recovery_codes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_user_id UUID NOT NULL REFERENCES central_admin_users(id) ON DELETE CASCADE,
  code_hash TEXT NOT NULL,
  used_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS central_admin_mfa_recovery_user_idx ON central_admin_mfa_recovery_codes (admin_user_id);

-- ============================================================================
-- 2. IMMUTABLE AUDIT LOGS & PLATFORM CONFIGURATION
-- ============================================================================

CREATE TABLE IF NOT EXISTS central_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_admin_id UUID REFERENCES central_admin_users(id) ON DELETE SET NULL,
  actor_email VARCHAR(255),
  actor_role_key VARCHAR(50),
  action VARCHAR(120) NOT NULL,
  resource_type VARCHAR(80) NOT NULL,
  resource_id VARCHAR(128),
  outcome VARCHAR(20) NOT NULL DEFAULT 'SUCCESS',
  request_id VARCHAR(64),
  ip_address VARCHAR(64),
  user_agent TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS central_audit_logs_actor_idx ON central_audit_logs (actor_admin_id);
CREATE INDEX IF NOT EXISTS central_audit_logs_action_idx ON central_audit_logs (action);
CREATE INDEX IF NOT EXISTS central_audit_logs_created_idx ON central_audit_logs (created_at);

CREATE OR REPLACE FUNCTION prevent_central_audit_mutation()
RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'central_audit_logs is append-only and cannot be modified or deleted';
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_prevent_central_audit_update ON central_audit_logs;
CREATE TRIGGER trg_prevent_central_audit_update
  BEFORE UPDATE OR DELETE ON central_audit_logs
  FOR EACH ROW
  EXECUTE FUNCTION prevent_central_audit_mutation();

CREATE TABLE IF NOT EXISTS central_platform_configs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  config_key VARCHAR(100) NOT NULL,
  config_value JSONB NOT NULL,
  description TEXT NOT NULL,
  updated_by_admin_id UUID REFERENCES central_admin_users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS central_platform_configs_key_uidx ON central_platform_configs (config_key);

-- ============================================================================
-- 3. APPLICATIONS & STORE LIFECYCLE REGISTRY
-- ============================================================================

CREATE TABLE IF NOT EXISTS central_applications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  application_key VARCHAR(40) NOT NULL,
  display_name VARCHAR(120) NOT NULL,
  description TEXT NOT NULL,
  primary_store VARCHAR(40) NOT NULL,
  supported_platforms JSONB NOT NULL DEFAULT '[]'::jsonb,
  store_identifier VARCHAR(180),
  store_listing_url TEXT,
  lifecycle_state VARCHAR(40) NOT NULL DEFAULT 'IN_DEVELOPMENT',
  is_publicly_published BOOLEAN NOT NULL DEFAULT false,
  current_production_version VARCHAR(40),
  minimum_supported_version VARCHAR(40),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS central_applications_key_uidx ON central_applications (application_key);

CREATE TABLE IF NOT EXISTS central_app_releases (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id UUID NOT NULL REFERENCES central_applications(id) ON DELETE CASCADE,
  application_key VARCHAR(40) NOT NULL,
  distribution_channel VARCHAR(40) NOT NULL,
  release_track VARCHAR(30) NOT NULL,
  platform VARCHAR(30) NOT NULL,
  version VARCHAR(40) NOT NULL,
  build_number INTEGER NOT NULL,
  lifecycle_stage VARCHAR(40) NOT NULL,
  store_submission_ref VARCHAR(120),
  artifact_sha256 VARCHAR(64),
  release_notes TEXT,
  rollout_percentage INTEGER NOT NULL DEFAULT 0,
  is_mandatory_update BOOLEAN NOT NULL DEFAULT false,
  submitted_at TIMESTAMPTZ,
  published_at TIMESTAMPTZ,
  created_by_admin_id UUID REFERENCES central_admin_users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS central_app_releases_unique_build_uidx
  ON central_app_releases (application_key, platform, release_track, version, build_number);
CREATE INDEX IF NOT EXISTS central_app_releases_app_stage_idx
  ON central_app_releases (application_key, lifecycle_stage);

-- ============================================================================
-- 4. OWNERS, GYMS & PRIVACY-FIRST MEMBER DIRECTORY
-- ============================================================================

CREATE TABLE IF NOT EXISTS central_owner_accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  external_owner_id VARCHAR(128),
  email VARCHAR(255) NOT NULL,
  full_name VARCHAR(150) NOT NULL,
  phone VARCHAR(30),
  account_status VARCHAR(30) NOT NULL DEFAULT 'ACTIVE',
  owner_app_enrolled BOOLEAN NOT NULL DEFAULT false,
  registered_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_seen_at TIMESTAMPTZ,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS central_owner_accounts_email_uidx ON central_owner_accounts (email);
CREATE INDEX IF NOT EXISTS central_owner_accounts_ext_id_idx ON central_owner_accounts (external_owner_id);

CREATE TABLE IF NOT EXISTS central_gym_registry (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  external_gym_id VARCHAR(128) NOT NULL,
  gym_name VARCHAR(200) NOT NULL,
  city VARCHAR(100),
  state VARCHAR(100),
  country VARCHAR(100) DEFAULT 'India',
  status VARCHAR(30) NOT NULL DEFAULT 'ACTIVE',
  plan_tier VARCHAR(50) DEFAULT 'STANDARD',
  active_member_count INTEGER NOT NULL DEFAULT 0,
  desktop_install_count INTEGER NOT NULL DEFAULT 0,
  last_synced_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS central_gym_registry_ext_gym_uidx ON central_gym_registry (external_gym_id);
CREATE INDEX IF NOT EXISTS central_gym_registry_status_idx ON central_gym_registry (status);

CREATE TABLE IF NOT EXISTS central_owner_gym_links (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  owner_account_id UUID NOT NULL REFERENCES central_owner_accounts(id) ON DELETE CASCADE,
  gym_registry_id UUID NOT NULL REFERENCES central_gym_registry(id) ON DELETE CASCADE,
  relationship_role VARCHAR(40) NOT NULL DEFAULT 'PRIMARY_OWNER',
  is_primary BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS central_owner_gym_links_uidx
  ON central_owner_gym_links (owner_account_id, gym_registry_id);

CREATE TABLE IF NOT EXISTS central_member_directory (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  gym_registry_id UUID NOT NULL REFERENCES central_gym_registry(id) ON DELETE CASCADE,
  external_member_id VARCHAR(128) NOT NULL,
  display_name VARCHAR(150),
  contact_channel_hash VARCHAR(64),
  membership_status VARCHAR(30) NOT NULL DEFAULT 'ACTIVE',
  member_app_enrolled BOOLEAN NOT NULL DEFAULT false,
  deletion_requested_at TIMESTAMPTZ,
  anonymized_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS central_member_directory_gym_member_uidx
  ON central_member_directory (gym_registry_id, external_member_id);

CREATE TABLE IF NOT EXISTS central_member_consents (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  member_directory_id UUID NOT NULL REFERENCES central_member_directory(id) ON DELETE CASCADE,
  gym_operational BOOLEAN NOT NULL DEFAULT true,
  gym_promotional BOOLEAN NOT NULL DEFAULT false,
  gymdeck_promotional BOOLEAN NOT NULL DEFAULT false,
  member_app_notifications BOOLEAN NOT NULL DEFAULT false,
  consent_source VARCHAR(60) NOT NULL DEFAULT 'MEMBER_APP',
  recorded_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS central_member_consents_member_uidx
  ON central_member_consents (member_directory_id);

-- ============================================================================
-- 5. DEVICES, INSTALLATIONS & ISOLATED TELEMETRY
-- ============================================================================

CREATE TABLE IF NOT EXISTS central_devices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  device_fingerprint_hash VARCHAR(128) NOT NULL,
  platform VARCHAR(30) NOT NULL,
  os_version VARCHAR(80),
  device_model VARCHAR(120),
  architecture VARCHAR(40),
  first_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS central_devices_fingerprint_uidx ON central_devices (device_fingerprint_hash);

CREATE TABLE IF NOT EXISTS central_installations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  installation_id VARCHAR(128) NOT NULL,
  application_id UUID NOT NULL REFERENCES central_applications(id) ON DELETE RESTRICT,
  application_key VARCHAR(40) NOT NULL,
  device_id UUID REFERENCES central_devices(id) ON DELETE SET NULL,
  gym_registry_id UUID REFERENCES central_gym_registry(id) ON DELETE SET NULL,
  external_gym_id VARCHAR(128),
  distribution_channel VARCHAR(40) NOT NULL,
  release_track VARCHAR(30) NOT NULL,
  platform VARCHAR(30) NOT NULL,
  app_version VARCHAR(40) NOT NULL,
  build_number INTEGER,
  status VARCHAR(30) NOT NULL DEFAULT 'ACTIVE',
  is_test_installation BOOLEAN NOT NULL DEFAULT true,
  installed_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_heartbeat_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  last_sync_status VARCHAR(40),
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS central_installations_install_id_uidx ON central_installations (installation_id);
CREATE INDEX IF NOT EXISTS central_installations_app_track_idx ON central_installations (application_key, release_track);
CREATE INDEX IF NOT EXISTS central_installations_heartbeat_idx ON central_installations (last_heartbeat_at);

CREATE TABLE IF NOT EXISTS central_telemetry_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id VARCHAR(128) NOT NULL,
  installation_id VARCHAR(128) NOT NULL,
  application_key VARCHAR(40) NOT NULL,
  release_track VARCHAR(30) NOT NULL,
  platform VARCHAR(30) NOT NULL,
  app_version VARCHAR(40) NOT NULL,
  event_type VARCHAR(50) NOT NULL,
  is_test_event BOOLEAN NOT NULL DEFAULT true,
  payload JSONB NOT NULL DEFAULT '{}'::jsonb,
  occurred_at TIMESTAMPTZ NOT NULL,
  received_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS central_telemetry_events_event_id_uidx ON central_telemetry_events (event_id);
CREATE INDEX IF NOT EXISTS central_telemetry_events_install_idx ON central_telemetry_events (installation_id);

CREATE TABLE IF NOT EXISTS central_system_health_snapshots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  service_name VARCHAR(80) NOT NULL,
  status VARCHAR(30) NOT NULL,
  latency_ms INTEGER,
  error_rate_percent INTEGER,
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  captured_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS central_health_snapshots_service_idx ON central_system_health_snapshots (service_name, captured_at);

CREATE TABLE IF NOT EXISTS central_sync_monitor_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  installation_id VARCHAR(128) NOT NULL,
  external_gym_id VARCHAR(128),
  sync_direction VARCHAR(20) NOT NULL,
  outcome VARCHAR(30) NOT NULL,
  records_processed INTEGER NOT NULL DEFAULT 0,
  duration_ms INTEGER,
  error_code VARCHAR(80),
  observed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS central_sync_monitor_install_idx ON central_sync_monitor_events (installation_id, observed_at);

-- ============================================================================
-- 6. PROMOTIONAL CAMPAIGNS, PLACEMENTS & DELIVERY TELEMETRY
-- ============================================================================

CREATE TABLE IF NOT EXISTS central_ad_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  template_key VARCHAR(80) NOT NULL,
  name VARCHAR(150) NOT NULL,
  layout_type VARCHAR(40) NOT NULL,
  schema_version INTEGER NOT NULL DEFAULT 1,
  slot_schema JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_by_admin_id UUID REFERENCES central_admin_users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS central_ad_templates_key_uidx ON central_ad_templates (template_key);

CREATE TABLE IF NOT EXISTS central_promotional_placements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id UUID NOT NULL REFERENCES central_applications(id) ON DELETE CASCADE,
  application_key VARCHAR(40) NOT NULL,
  placement_key VARCHAR(80) NOT NULL,
  display_name VARCHAR(150) NOT NULL,
  supported_layouts JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_enabled BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS central_promo_placements_app_key_uidx
  ON central_promotional_placements (application_key, placement_key);

CREATE TABLE IF NOT EXISTS central_ad_creatives (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  template_id UUID NOT NULL REFERENCES central_ad_templates(id) ON DELETE RESTRICT,
  creative_name VARCHAR(150) NOT NULL,
  headline VARCHAR(160) NOT NULL,
  body_copy TEXT,
  cta_label VARCHAR(60),
  cta_target_url TEXT,
  media_url TEXT,
  theme_tokens JSONB NOT NULL DEFAULT '{}'::jsonb,
  status VARCHAR(30) NOT NULL DEFAULT 'DRAFT',
  created_by_admin_id UUID REFERENCES central_admin_users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS central_ad_creatives_template_idx ON central_ad_creatives (template_id);

CREATE TABLE IF NOT EXISTS central_ad_campaigns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_key VARCHAR(80) NOT NULL,
  name VARCHAR(160) NOT NULL,
  creative_id UUID NOT NULL REFERENCES central_ad_creatives(id) ON DELETE RESTRICT,
  status VARCHAR(30) NOT NULL DEFAULT 'DRAFT',
  priority INTEGER NOT NULL DEFAULT 100,
  starts_at TIMESTAMPTZ,
  ends_at TIMESTAMPTZ,
  targeting_rules JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_by_admin_id UUID REFERENCES central_admin_users(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS central_ad_campaigns_key_uidx ON central_ad_campaigns (campaign_key);
CREATE INDEX IF NOT EXISTS central_ad_campaigns_status_idx ON central_ad_campaigns (status, starts_at, ends_at);

CREATE TABLE IF NOT EXISTS central_campaign_distributions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id UUID NOT NULL REFERENCES central_ad_campaigns(id) ON DELETE CASCADE,
  application_key VARCHAR(40) NOT NULL,
  placement_key VARCHAR(80) NOT NULL,
  min_app_version VARCHAR(40),
  max_app_version VARCHAR(40),
  platforms JSONB NOT NULL DEFAULT '[]'::jsonb,
  is_enabled BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS central_campaign_dist_unique_uidx
  ON central_campaign_distributions (campaign_id, application_key, placement_key);
CREATE INDEX IF NOT EXISTS central_campaign_dist_app_placement_idx
  ON central_campaign_distributions (application_key, placement_key);

CREATE TABLE IF NOT EXISTS central_campaign_delivery_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id VARCHAR(128) NOT NULL,
  campaign_id UUID NOT NULL REFERENCES central_ad_campaigns(id) ON DELETE CASCADE,
  application_key VARCHAR(40) NOT NULL,
  placement_key VARCHAR(80) NOT NULL,
  installation_id VARCHAR(128),
  platform VARCHAR(30) NOT NULL,
  app_version VARCHAR(40) NOT NULL,
  event_type VARCHAR(40) NOT NULL,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  occurred_at TIMESTAMPTZ NOT NULL,
  received_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS central_campaign_delivery_event_uidx
  ON central_campaign_delivery_events (event_id);
CREATE INDEX IF NOT EXISTS central_campaign_delivery_campaign_type_idx
  ON central_campaign_delivery_events (campaign_id, event_type);

-- ============================================================================
-- 7. IDEMPOTENT FOUNDATION SEEDS (NO FICTIONAL INSTALLATIONS OR PROD DATA)
-- ============================================================================

INSERT INTO central_roles (role_key, display_name, description, permissions, is_system_role)
VALUES
  (
    'SUPER_ADMIN',
    'Super Administrator',
    'Full internal control over GymDeck Central personnel, security, releases, promotions, and platform config.',
    '["central.overview.read","central.installations.read","central.gyms.read","central.members.read","central.ads.read","central.ads.manage","central.ads.publish","central.content.manage","central.releases.read","central.releases.manage","central.health.read","central.admin.users.read","central.admin.users.manage","central.audit.read","central.config.manage"]'::jsonb,
    true
  ),
  (
    'ENGINEERING_ADMIN',
    'Engineering Administrator',
    'Manages application store releases, telemetry health, synchronization monitoring, and audit inspection.',
    '["central.overview.read","central.installations.read","central.releases.read","central.releases.manage","central.health.read","central.audit.read"]'::jsonb,
    true
  ),
  (
    'MARKETING_ADMIN',
    'Marketing Administrator',
    'Designs and publishes remote promotional campaigns, templates, and in-app placements.',
    '["central.overview.read","central.ads.read","central.ads.manage","central.ads.publish","central.content.manage"]'::jsonb,
    true
  ),
  (
    'CUSTOMER_OPERATIONS',
    'Customer Operations',
    'Monitors gym onboarding, owner accounts, consent-gated member directory metadata, and sync status.',
    '["central.overview.read","central.installations.read","central.gyms.read","central.members.read","central.health.read"]'::jsonb,
    true
  ),
  (
    'ANALYST',
    'Ecosystem Analyst',
    'Read-only access to executive overview, installations, gyms, promotions, and application health metrics.',
    '["central.overview.read","central.installations.read","central.gyms.read","central.ads.read","central.releases.read","central.health.read"]'::jsonb,
    true
  )
ON CONFLICT (role_key) DO NOTHING;

INSERT INTO central_applications (
  application_key,
  display_name,
  description,
  primary_store,
  supported_platforms,
  lifecycle_state,
  is_publicly_published
)
VALUES
  (
    'DESKTOP',
    'GymDeck Desktop ERP',
    'Local-first Tauri v2 + Rust gym operations desktop application distributed via Microsoft Store.',
    'MICROSOFT_STORE',
    '["WINDOWS","MACOS","LINUX"]'::jsonb,
    'IN_DEVELOPMENT',
    false
  ),
  (
    'OWNER_MOBILE',
    'GymDeck Owner Mobile',
    'Expo React Native mobile cockpit for gym owners distributed via Google Play Store.',
    'GOOGLE_PLAY',
    '["ANDROID","IOS"]'::jsonb,
    'IN_DEVELOPMENT',
    false
  ),
  (
    'MEMBER_MOBILE',
    'GymDeck Member Mobile',
    'Expo React Native companion app for gym members distributed via Google Play Store.',
    'GOOGLE_PLAY',
    '["ANDROID","IOS"]'::jsonb,
    'IN_DEVELOPMENT',
    false
  )
ON CONFLICT (application_key) DO NOTHING;

INSERT INTO central_promotional_placements (
  application_id,
  application_key,
  placement_key,
  display_name,
  supported_layouts,
  is_enabled
)
SELECT
  id,
  application_key,
  seed.placement_key,
  seed.display_name,
  seed.supported_layouts,
  true
FROM central_applications
JOIN (
  VALUES
    ('DESKTOP', 'desktop_dashboard_banner', 'Desktop Dashboard Banner', '["BANNER","INLINE_NOTICE"]'::jsonb),
    ('OWNER_MOBILE', 'owner_home_promo_card', 'Owner App Home Promo Card', '["CARD","BANNER"]'::jsonb),
    ('MEMBER_MOBILE', 'member_home_promo_card', 'Member App Home Promo Card', '["CARD","BANNER"]'::jsonb)
) AS seed(app_key, placement_key, display_name, supported_layouts)
  ON central_applications.application_key = seed.app_key
ON CONFLICT (application_key, placement_key) DO NOTHING;

INSERT INTO central_platform_configs (config_key, config_value, description)
VALUES
  (
    'telemetry.ingestion_policy',
    '{"protocolVersion":"v1","markNonProductionAsTest":true,"heartbeatIntervalSeconds":300}'::jsonb,
    'Controls Central client telemetry ingestion behavior and test-vs-production isolation.'
  ),
  (
    'promotions.manifest_policy',
    '{"protocolVersion":"v1","cacheMaxAgeSeconds":300,"omitEmptyPlacements":true,"requireHmacSignature":true}'::jsonb,
    'Controls remote promotional configuration manifest caching, signing, and empty-slot omission.'
  )
ON CONFLICT (config_key) DO NOTHING;
