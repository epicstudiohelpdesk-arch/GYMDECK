-- ============================================================================
-- GymDeck Central — Marketplace Governance, Company UPI & Ad Rate Cards (0010)
-- ============================================================================

CREATE TABLE IF NOT EXISTS central_company_bank_accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  label VARCHAR(100) NOT NULL,
  beneficiary_name VARCHAR(255) NOT NULL,
  upi_vpa VARCHAR(255) NOT NULL,
  bank_name VARCHAR(128),
  account_number_enc TEXT,
  account_number_last4 VARCHAR(4),
  ifsc_code VARCHAR(16),
  qr_payload_template TEXT,
  is_primary BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS marketplace_feature_flags (
  flag_key VARCHAR(80) PRIMARY KEY,
  phase_p1_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  phase_p2_enabled BOOLEAN NOT NULL DEFAULT TRUE,
  phase_p3_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  allow_external_suppliers BOOLEAN NOT NULL DEFAULT FALSE,
  allow_sponsored_ads BOOLEAN NOT NULL DEFAULT FALSE,
  allow_platform_courier BOOLEAN NOT NULL DEFAULT FALSE,
  per_gym_overrides_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_by_admin_id UUID,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS marketplace_commission_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  rule_name VARCHAR(100) NOT NULL,
  default_commission_bps INTEGER NOT NULL DEFAULT 1000,
  hold_days INTEGER NOT NULL DEFAULT 7,
  gst_tcs_bps INTEGER NOT NULL DEFAULT 100,
  enforce_tcs BOOLEAN NOT NULL DEFAULT FALSE,
  category_overrides_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS marketplace_ad_rate_cards (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  billing_model VARCHAR(24) NOT NULL,
  scope VARCHAR(24) NOT NULL,
  slot_duration VARCHAR(24) NOT NULL,
  unit_price_minor BIGINT NOT NULL,
  min_budget_minor BIGINT NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_mp_ad_model CHECK (billing_model IN ('FLAT_SLOT', 'CPC')),
  CONSTRAINT chk_mp_ad_scope CHECK (scope IN ('OWN_GYM', 'CITY', 'ALL_GYMS'))
);
CREATE UNIQUE INDEX IF NOT EXISTS uidx_mp_ad_rate_combo
  ON marketplace_ad_rate_cards (billing_model, scope, slot_duration);

CREATE TABLE IF NOT EXISTS marketplace_sponsored_campaigns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  central_campaign_id UUID REFERENCES central_ad_campaigns(id) ON DELETE SET NULL,
  seller_id UUID NOT NULL,
  product_id UUID NOT NULL,
  target_gym_ids_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  target_cities_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  billing_model VARCHAR(24) NOT NULL,
  slot_duration VARCHAR(24),
  unit_rate_minor BIGINT NOT NULL,
  budget_minor BIGINT NOT NULL,
  spent_minor BIGINT NOT NULL DEFAULT 0,
  impressions_count INTEGER NOT NULL DEFAULT 0,
  clicks_count INTEGER NOT NULL DEFAULT 0,
  conversions_count INTEGER NOT NULL DEFAULT 0,
  status VARCHAR(32) NOT NULL DEFAULT 'PENDING_APPROVAL',
  starts_at TIMESTAMPTZ,
  ends_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_mp_sponsored_seller ON marketplace_sponsored_campaigns (seller_id, status);
CREATE INDEX IF NOT EXISTS idx_mp_sponsored_status ON marketplace_sponsored_campaigns (status);

-- Seed default Company UPI receiving account placeholder (configurable in Central Web)
INSERT INTO central_company_bank_accounts (
  label, beneficiary_name, upi_vpa, bank_name, is_primary, is_active
)
SELECT
  'GymDeck Primary Marketplace UPI',
  'GymDeck Commerce Pvt Ltd',
  'gymdeck.marketplace@icici',
  'ICICI Bank',
  TRUE,
  TRUE
WHERE NOT EXISTS (SELECT 1 FROM central_company_bank_accounts);

-- Seed default marketplace feature flags
INSERT INTO marketplace_feature_flags (
  flag_key, phase_p1_enabled, phase_p2_enabled, phase_p3_enabled,
  allow_external_suppliers, allow_sponsored_ads, allow_platform_courier
) VALUES ('global', TRUE, TRUE, FALSE, FALSE, FALSE, FALSE)
ON CONFLICT (flag_key) DO NOTHING;

-- Seed default 10% commission and 7-day return hold rule
INSERT INTO marketplace_commission_rules (
  rule_name, default_commission_bps, hold_days, gst_tcs_bps, enforce_tcs, is_active
)
SELECT 'Default India Marketplace Rule (10% Fee, 7d Hold)', 1000, 7, 100, FALSE, TRUE
WHERE NOT EXISTS (SELECT 1 FROM marketplace_commission_rules);

-- Seed distinct Flat Slot (Daily/Weekly) & CPC rate cards
INSERT INTO marketplace_ad_rate_cards (billing_model, scope, slot_duration, unit_price_minor, min_budget_minor)
VALUES
  ('FLAT_SLOT', 'OWN_GYM', 'DAILY', 9900, 9900),
  ('FLAT_SLOT', 'OWN_GYM', 'WEEKLY', 49900, 49900),
  ('FLAT_SLOT', 'CITY', 'DAILY', 29900, 29900),
  ('FLAT_SLOT', 'CITY', 'WEEKLY', 149900, 149900),
  ('FLAT_SLOT', 'ALL_GYMS', 'DAILY', 79900, 79900),
  ('FLAT_SLOT', 'ALL_GYMS', 'WEEKLY', 399900, 399900),
  ('CPC', 'OWN_GYM', 'PER_CLICK', 400, 50000),
  ('CPC', 'CITY', 'PER_CLICK', 800, 100000),
  ('CPC', 'ALL_GYMS', 'PER_CLICK', 1200, 200000)
ON CONFLICT (billing_model, scope, slot_duration) DO NOTHING;

-- Seed MARKETPLACE_PRODUCT_CARD template and Shop placements into Central Ad Studio
INSERT INTO central_ad_templates (template_key, name, layout_type, schema_version, slot_schema, is_active)
VALUES (
  'MARKETPLACE_PRODUCT_CARD',
  'Marketplace Sponsored Product Card',
  'CARD',
  1,
  '{"badge":"Sponsored","fields":["productId","sellerId","headline","priceMinor","mrpMinor","imageUrl","ctaTargetUrl"]}'::jsonb,
  TRUE
)
ON CONFLICT (template_key) DO NOTHING;

INSERT INTO central_promotional_placements (
  application_id, application_key, placement_key, display_name, supported_layouts, is_enabled
)
SELECT
  id,
  application_key,
  seed.placement_key,
  seed.display_name,
  seed.supported_layouts,
  TRUE
FROM central_applications
JOIN (
  VALUES
    ('MEMBER_MOBILE', 'member_shop_home_slot', 'Member Shop Home Sponsored Slot', '["CARD"]'::jsonb),
    ('MEMBER_MOBILE', 'member_shop_category_slot', 'Member Shop Category Sponsored Slot', '["CARD"]'::jsonb)
) AS seed(app_key, placement_key, display_name, supported_layouts)
  ON central_applications.application_key = seed.app_key
ON CONFLICT (application_key, placement_key) DO NOTHING;

-- Grant central.marketplace.* RBAC permissions
UPDATE central_roles
SET permissions = permissions || '["central.marketplace.read","central.marketplace.sellers.manage","central.marketplace.products.moderate","central.marketplace.payments.verify","central.marketplace.payouts.settle","central.marketplace.config.manage","central.marketplace.disputes.manage","central.marketplace.ads.manage"]'::jsonb
WHERE role_key = 'SUPER_ADMIN';

UPDATE central_roles
SET permissions = permissions || '["central.marketplace.read","central.marketplace.sellers.manage","central.marketplace.products.moderate","central.marketplace.payments.verify","central.marketplace.payouts.settle","central.marketplace.disputes.manage"]'::jsonb
WHERE role_key = 'CUSTOMER_OPERATIONS';

UPDATE central_roles
SET permissions = permissions || '["central.marketplace.read","central.marketplace.ads.manage"]'::jsonb
WHERE role_key = 'MARKETING_ADMIN';

UPDATE central_roles
SET permissions = permissions || '["central.marketplace.read"]'::jsonb
WHERE role_key = 'ANALYST';
