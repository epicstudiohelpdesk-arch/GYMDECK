-- Migration 0018: GymDeck Logistics Gateway (GLG)
-- Adds provider registry, multi-pickup locations, shipping policies, rate quotes,
-- normalized multi-vendor shipments, event timelines, webhook ingestion/dedup,
-- COD reconciliation, NDR/RTO, reverse returns, durable operation recovery, and audit logs.

CREATE TABLE IF NOT EXISTS logistics_providers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  provider_key VARCHAR(40) NOT NULL UNIQUE,
  display_name VARCHAR(120) NOT NULL,
  mode VARCHAR(24) NOT NULL DEFAULT 'SANDBOX',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  supports_serviceability BOOLEAN NOT NULL DEFAULT TRUE,
  supports_rates BOOLEAN NOT NULL DEFAULT TRUE,
  supports_cod BOOLEAN NOT NULL DEFAULT TRUE,
  supports_reverse_pickup BOOLEAN NOT NULL DEFAULT TRUE,
  volumetric_divisor INTEGER NOT NULL DEFAULT 5000,
  config_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  last_health_check_at TIMESTAMPTZ,
  last_health_status VARCHAR(32),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS logistics_provider_accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  provider_key VARCHAR(40) NOT NULL,
  ownership_type VARCHAR(32) NOT NULL DEFAULT 'PLATFORM',
  seller_id UUID REFERENCES marketplace_sellers(id) ON DELETE CASCADE,
  account_label VARCHAR(150) NOT NULL,
  api_email_enc TEXT,
  api_password_enc TEXT,
  webhook_secret_hash VARCHAR(128),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_glg_accounts_provider_seller ON logistics_provider_accounts(provider_key, seller_id);

CREATE TABLE IF NOT EXISTS seller_pickup_locations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_id UUID NOT NULL REFERENCES marketplace_sellers(id) ON DELETE CASCADE,
  gym_id UUID REFERENCES gyms(id) ON DELETE SET NULL,
  provider_key VARCHAR(40) NOT NULL DEFAULT 'SHIPROCKET',
  provider_location_code VARCHAR(120) NOT NULL,
  provider_location_id VARCHAR(120),
  location_type VARCHAR(24) NOT NULL DEFAULT 'PICKUP',
  contact_name VARCHAR(150) NOT NULL,
  contact_phone VARCHAR(32) NOT NULL,
  contact_email VARCHAR(255),
  address_line1 TEXT NOT NULL,
  address_line2 TEXT,
  city VARCHAR(100) NOT NULL,
  state VARCHAR(100) NOT NULL,
  country VARCHAR(80) NOT NULL DEFAULT 'India',
  pincode VARCHAR(12) NOT NULL,
  verification_status VARCHAR(32) NOT NULL DEFAULT 'PENDING',
  is_primary BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  meta_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_glg_pickup_seller_code ON seller_pickup_locations(seller_id, provider_key, provider_location_code);
CREATE INDEX IF NOT EXISTS idx_glg_pickup_pincode ON seller_pickup_locations(pincode);

CREATE TABLE IF NOT EXISTS shipping_policies (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  policy_key VARCHAR(64) NOT NULL UNIQUE,
  name VARCHAR(150) NOT NULL,
  gym_id UUID REFERENCES gyms(id) ON DELETE CASCADE,
  model VARCHAR(32) NOT NULL DEFAULT 'CONDITIONAL_FREE',
  flat_rate_minor BIGINT NOT NULL DEFAULT 0,
  free_shipping_threshold_minor BIGINT NOT NULL DEFAULT 149900,
  max_platform_subsidy_minor BIGINT NOT NULL DEFAULT 0,
  seller_share_bps INTEGER NOT NULL DEFAULT 0,
  cod_fee_minor BIGINT NOT NULL DEFAULT 0,
  selection_strategy VARCHAR(32) NOT NULL DEFAULT 'BALANCED',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS shipping_rate_quotes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  provider_key VARCHAR(40) NOT NULL,
  pickup_pincode VARCHAR(12) NOT NULL,
  delivery_pincode VARCHAR(12) NOT NULL,
  actual_weight_grams INTEGER NOT NULL,
  volumetric_weight_grams INTEGER NOT NULL DEFAULT 0,
  chargeable_weight_grams INTEGER NOT NULL,
  is_cod BOOLEAN NOT NULL DEFAULT FALSE,
  declared_value_minor BIGINT NOT NULL DEFAULT 0,
  recommended_courier_id VARCHAR(64),
  recommended_courier_name VARCHAR(150),
  quoted_rate_minor BIGINT NOT NULL DEFAULT 0,
  options_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_glg_quotes_route ON shipping_rate_quotes(pickup_pincode, delivery_pincode);

CREATE TABLE IF NOT EXISTS logistics_shipments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shipment_number VARCHAR(48) NOT NULL UNIQUE,
  checkout_group_id UUID NOT NULL,
  order_id UUID NOT NULL REFERENCES marketplace_orders(id) ON DELETE CASCADE,
  seller_id UUID NOT NULL REFERENCES marketplace_sellers(id) ON DELETE RESTRICT,
  gym_id UUID NOT NULL REFERENCES gyms(id) ON DELETE CASCADE,
  pickup_location_id UUID REFERENCES seller_pickup_locations(id) ON DELETE SET NULL,
  provider_key VARCHAR(40) NOT NULL DEFAULT 'SHIPROCKET',
  is_mock_shipment BOOLEAN NOT NULL DEFAULT TRUE,
  provider_order_id VARCHAR(120),
  provider_shipment_id VARCHAR(120),
  awb_number VARCHAR(120),
  courier_company_id VARCHAR(64),
  courier_name VARCHAR(150),
  tracking_url TEXT,
  label_url TEXT,
  manifest_url TEXT,
  invoice_url TEXT,
  normalized_status VARCHAR(40) NOT NULL DEFAULT 'SHIPMENT_CREATED',
  raw_provider_status VARCHAR(120),
  raw_provider_status_code VARCHAR(40),
  payment_mode VARCHAR(16) NOT NULL DEFAULT 'PREPAID',
  cod_amount_minor BIGINT NOT NULL DEFAULT 0,
  actual_weight_grams INTEGER NOT NULL DEFAULT 500,
  length_cm INTEGER NOT NULL DEFAULT 15,
  breadth_cm INTEGER NOT NULL DEFAULT 12,
  height_cm INTEGER NOT NULL DEFAULT 10,
  volumetric_weight_grams INTEGER NOT NULL DEFAULT 360,
  actual_courier_cost_minor BIGINT NOT NULL DEFAULT 0,
  customer_shipping_charge_minor BIGINT NOT NULL DEFAULT 0,
  seller_shipping_share_minor BIGINT NOT NULL DEFAULT 0,
  platform_subsidy_minor BIGINT NOT NULL DEFAULT 0,
  cod_fee_minor BIGINT NOT NULL DEFAULT 0,
  reverse_shipping_minor BIGINT NOT NULL DEFAULT 0,
  rto_charge_minor BIGINT NOT NULL DEFAULT 0,
  estimated_delivery_at TIMESTAMPTZ,
  pickup_scheduled_at TIMESTAMPTZ,
  picked_up_at TIMESTAMPTZ,
  delivered_at TIMESTAMPTZ,
  last_tracked_at TIMESTAMPTZ,
  last_webhook_at TIMESTAMPTZ,
  meta_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_glg_shipments_order ON logistics_shipments(order_id);
CREATE INDEX IF NOT EXISTS idx_glg_shipments_checkout_group ON logistics_shipments(checkout_group_id);
CREATE INDEX IF NOT EXISTS idx_glg_shipments_seller_status ON logistics_shipments(seller_id, normalized_status);
CREATE INDEX IF NOT EXISTS idx_glg_shipments_awb ON logistics_shipments(awb_number);
CREATE INDEX IF NOT EXISTS idx_glg_shipments_provider_sid ON logistics_shipments(provider_shipment_id);

CREATE TABLE IF NOT EXISTS logistics_shipment_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shipment_id UUID NOT NULL REFERENCES logistics_shipments(id) ON DELETE CASCADE,
  order_item_id UUID NOT NULL REFERENCES marketplace_order_items(id) ON DELETE CASCADE,
  sku VARCHAR(80) NOT NULL,
  title VARCHAR(255) NOT NULL,
  qty INTEGER NOT NULL,
  unit_price_minor BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_glg_shipment_items_shipment ON logistics_shipment_items(shipment_id);

CREATE TABLE IF NOT EXISTS logistics_shipment_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shipment_id UUID NOT NULL REFERENCES logistics_shipments(id) ON DELETE CASCADE,
  event_fingerprint VARCHAR(128) NOT NULL,
  normalized_status VARCHAR(40) NOT NULL,
  raw_provider_status VARCHAR(120),
  raw_provider_status_code VARCHAR(40),
  source VARCHAR(32) NOT NULL,
  location VARCHAR(200),
  activity TEXT,
  occurred_at TIMESTAMPTZ NOT NULL,
  raw_payload_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_glg_events_fingerprint ON logistics_shipment_events(shipment_id, event_fingerprint);
CREATE INDEX IF NOT EXISTS idx_glg_events_shipment_time ON logistics_shipment_events(shipment_id, occurred_at);

CREATE TABLE IF NOT EXISTS logistics_webhook_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  provider_key VARCHAR(40) NOT NULL,
  event_key VARCHAR(160) NOT NULL,
  awb_number VARCHAR(120),
  provider_shipment_id VARCHAR(120),
  processing_status VARCHAR(24) NOT NULL DEFAULT 'RECEIVED',
  retry_count INTEGER NOT NULL DEFAULT 0,
  error_message TEXT,
  payload_json JSONB NOT NULL,
  received_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  processed_at TIMESTAMPTZ
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_glg_webhook_provider_event ON logistics_webhook_events(provider_key, event_key);
CREATE INDEX IF NOT EXISTS idx_glg_webhook_status ON logistics_webhook_events(processing_status);

CREATE TABLE IF NOT EXISTS logistics_cod_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shipment_id UUID NOT NULL UNIQUE REFERENCES logistics_shipments(id) ON DELETE CASCADE,
  order_id UUID NOT NULL REFERENCES marketplace_orders(id) ON DELETE CASCADE,
  seller_id UUID NOT NULL REFERENCES marketplace_sellers(id) ON DELETE RESTRICT,
  expected_cod_minor BIGINT NOT NULL,
  collected_minor BIGINT NOT NULL DEFAULT 0,
  remitted_minor BIGINT NOT NULL DEFAULT 0,
  provider_fee_minor BIGINT NOT NULL DEFAULT 0,
  variance_minor BIGINT NOT NULL DEFAULT 0,
  cod_status VARCHAR(32) NOT NULL DEFAULT 'COD_PENDING',
  remittance_ref VARCHAR(120),
  collected_at TIMESTAMPTZ,
  remitted_at TIMESTAMPTZ,
  reconciled_at TIMESTAMPTZ,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_glg_cod_seller_status ON logistics_cod_transactions(seller_id, cod_status);

CREATE TABLE IF NOT EXISTS logistics_ndr_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shipment_id UUID NOT NULL REFERENCES logistics_shipments(id) ON DELETE CASCADE,
  order_id UUID NOT NULL REFERENCES marketplace_orders(id) ON DELETE CASCADE,
  seller_id UUID NOT NULL REFERENCES marketplace_sellers(id) ON DELETE RESTRICT,
  attempt_number INTEGER NOT NULL DEFAULT 1,
  ndr_reason TEXT NOT NULL,
  provider_ndr_code VARCHAR(64),
  status VARCHAR(32) NOT NULL DEFAULT 'NDR_PENDING',
  resolution_action VARCHAR(64),
  resolution_notes TEXT,
  reported_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  resolved_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_glg_ndr_shipment ON logistics_ndr_records(shipment_id);

CREATE TABLE IF NOT EXISTS logistics_rto_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  shipment_id UUID NOT NULL UNIQUE REFERENCES logistics_shipments(id) ON DELETE CASCADE,
  order_id UUID NOT NULL REFERENCES marketplace_orders(id) ON DELETE CASCADE,
  seller_id UUID NOT NULL REFERENCES marketplace_sellers(id) ON DELETE RESTRICT,
  rto_reason TEXT NOT NULL,
  rto_status VARCHAR(32) NOT NULL DEFAULT 'RTO_INITIATED',
  rto_awb_number VARCHAR(120),
  reverse_shipping_minor BIGINT NOT NULL DEFAULT 0,
  inventory_restocked BOOLEAN NOT NULL DEFAULT FALSE,
  initiated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  delivered_at TIMESTAMPTZ,
  inspected_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_glg_rto_seller ON logistics_rto_records(seller_id, rto_status);

CREATE TABLE IF NOT EXISTS logistics_return_shipments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  return_request_id UUID NOT NULL UNIQUE REFERENCES marketplace_returns(id) ON DELETE CASCADE,
  forward_shipment_id UUID REFERENCES logistics_shipments(id) ON DELETE SET NULL,
  order_id UUID NOT NULL REFERENCES marketplace_orders(id) ON DELETE CASCADE,
  seller_id UUID NOT NULL REFERENCES marketplace_sellers(id) ON DELETE RESTRICT,
  provider_key VARCHAR(40) NOT NULL DEFAULT 'SHIPROCKET',
  provider_return_order_id VARCHAR(120),
  reverse_awb_number VARCHAR(120),
  status VARCHAR(32) NOT NULL DEFAULT 'RETURN_REQUESTED',
  reverse_shipping_minor BIGINT NOT NULL DEFAULT 0,
  is_mock BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS logistics_operation_records (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  idempotency_key VARCHAR(160) NOT NULL UNIQUE,
  operation_type VARCHAR(48) NOT NULL,
  order_id UUID REFERENCES marketplace_orders(id) ON DELETE CASCADE,
  shipment_id UUID REFERENCES logistics_shipments(id) ON DELETE CASCADE,
  provider_key VARCHAR(40) NOT NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'IN_PROGRESS',
  provider_ref VARCHAR(120),
  response_json JSONB,
  error_message TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS logistics_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_type VARCHAR(24) NOT NULL,
  actor_id VARCHAR(120) NOT NULL,
  action VARCHAR(100) NOT NULL,
  resource_type VARCHAR(48) NOT NULL,
  resource_id VARCHAR(120) NOT NULL,
  metadata_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_glg_audit_resource ON logistics_audit_logs(resource_type, resource_id);

-- Seed default Shiprocket provider & global balanced shipping policy
INSERT INTO logistics_providers (provider_key, display_name, mode, is_active, volumetric_divisor)
VALUES ('SHIPROCKET', 'Shiprocket Aggregator', 'SANDBOX', TRUE, 5000)
ON CONFLICT (provider_key) DO NOTHING;

INSERT INTO shipping_policies (
  policy_key, name, model, flat_rate_minor, free_shipping_threshold_minor,
  max_platform_subsidy_minor, seller_share_bps, cod_fee_minor, selection_strategy
)
VALUES (
  'global_default',
  'GymDeck Standard Marketplace Shipping Policy',
  'CONDITIONAL_FREE',
  4900,
  149900,
  2500,
  0,
  2000,
  'BALANCED'
)
ON CONFLICT (policy_key) DO NOTHING;
