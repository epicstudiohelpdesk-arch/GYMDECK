-- ============================================================================
-- GymDeck Cloud Backend — Seller Marketplace ("Shop") Foundation (0013)
-- Additive-only migration. Preserves all existing tables and data.
-- ============================================================================

CREATE TABLE IF NOT EXISTS marketplace_sellers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_type VARCHAR(32) NOT NULL DEFAULT 'GYM_OWNER',
  gym_id UUID REFERENCES gyms(id) ON DELETE SET NULL,
  owner_user_id UUID REFERENCES users(id) ON DELETE SET NULL,
  business_name VARCHAR(255) NOT NULL,
  display_name VARCHAR(150) NOT NULL,
  pan_enc TEXT,
  pan_last4 VARCHAR(4),
  gstin VARCHAR(15),
  fssai_number VARCHAR(20),
  payout_upi_vpa_enc TEXT,
  payout_upi_vpa_masked VARCHAR(120),
  payout_bank_account_enc TEXT,
  payout_bank_account_last4 VARCHAR(4),
  payout_bank_ifsc VARCHAR(16),
  payout_bank_beneficiary VARCHAR(150),
  status VARCHAR(32) NOT NULL DEFAULT 'APPLIED',
  verified_badge BOOLEAN NOT NULL DEFAULT FALSE,
  commission_bps_override INTEGER,
  rejection_reason TEXT,
  suspension_reason TEXT,
  approved_at TIMESTAMPTZ,
  approved_by_admin_id UUID,
  city VARCHAR(100),
  state VARCHAR(100),
  pincode VARCHAR(10),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_mp_seller_type CHECK (seller_type IN ('GYM_OWNER', 'EXTERNAL_SUPPLIER')),
  CONSTRAINT chk_mp_seller_status CHECK (status IN ('APPLIED', 'KYC_PENDING', 'UNDER_REVIEW', 'APPROVED', 'REJECTED', 'SUSPENDED'))
);

CREATE UNIQUE INDEX IF NOT EXISTS uidx_mp_sellers_gym_owner
  ON marketplace_sellers (gym_id)
  WHERE seller_type = 'GYM_OWNER' AND gym_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS idx_mp_sellers_gym ON marketplace_sellers (gym_id);
CREATE INDEX IF NOT EXISTS idx_mp_sellers_status ON marketplace_sellers (status);

CREATE TABLE IF NOT EXISTS marketplace_seller_accounts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_id UUID NOT NULL REFERENCES marketplace_sellers(id) ON DELETE CASCADE,
  email VARCHAR(255) NOT NULL UNIQUE,
  phone VARCHAR(32),
  password_hash TEXT NOT NULL,
  status VARCHAR(32) NOT NULL DEFAULT 'ACTIVE',
  last_login_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_mp_seller_accounts_seller ON marketplace_seller_accounts (seller_id);

CREATE TABLE IF NOT EXISTS marketplace_seller_kyc (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_id UUID NOT NULL REFERENCES marketplace_sellers(id) ON DELETE CASCADE,
  doc_type VARCHAR(40) NOT NULL,
  file_url TEXT NOT NULL,
  file_hash_sha256 VARCHAR(64),
  mime_type VARCHAR(80),
  verified_status VARCHAR(24) NOT NULL DEFAULT 'PENDING',
  review_notes TEXT,
  reviewed_by_admin_id UUID,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_mp_kyc_status CHECK (verified_status IN ('PENDING', 'VERIFIED', 'REJECTED'))
);
CREATE INDEX IF NOT EXISTS idx_mp_seller_kyc_seller ON marketplace_seller_kyc (seller_id);

CREATE TABLE IF NOT EXISTS marketplace_products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_id UUID NOT NULL REFERENCES marketplace_sellers(id) ON DELETE CASCADE,
  gym_id UUID REFERENCES gyms(id) ON DELETE SET NULL,
  title VARCHAR(255) NOT NULL,
  slug VARCHAR(255) NOT NULL,
  brand VARCHAR(120) NOT NULL,
  category VARCHAR(64) NOT NULL,
  description TEXT NOT NULL,
  ingredients TEXT,
  fssai_license VARCHAR(20),
  nutrition_info_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  images_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  status VARCHAR(32) NOT NULL DEFAULT 'DRAFT',
  moderation_reason TEXT,
  moderated_by_admin_id UUID,
  moderated_at TIMESTAMPTZ,
  supports_gym_pickup BOOLEAN NOT NULL DEFAULT TRUE,
  supports_self_delivery BOOLEAN NOT NULL DEFAULT FALSE,
  supports_platform_courier BOOLEAN NOT NULL DEFAULT FALSE,
  avg_rating_milli INTEGER NOT NULL DEFAULT 0,
  review_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_mp_product_status CHECK (status IN ('DRAFT', 'PENDING_REVIEW', 'LIVE', 'REJECTED', 'TAKEN_DOWN', 'OUT_OF_STOCK'))
);
CREATE INDEX IF NOT EXISTS idx_mp_products_seller_status ON marketplace_products (seller_id, status);
CREATE INDEX IF NOT EXISTS idx_mp_products_gym_status ON marketplace_products (gym_id, status);
CREATE INDEX IF NOT EXISTS idx_mp_products_cat_status ON marketplace_products (category, status);

CREATE TABLE IF NOT EXISTS marketplace_product_variants (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id UUID NOT NULL REFERENCES marketplace_products(id) ON DELETE CASCADE,
  sku VARCHAR(80) NOT NULL,
  flavour VARCHAR(80),
  size_label VARCHAR(80),
  mrp_minor BIGINT NOT NULL,
  price_minor BIGINT NOT NULL,
  gst_rate_bps INTEGER NOT NULL DEFAULT 1800,
  hsn_code VARCHAR(16),
  weight_grams INTEGER NOT NULL DEFAULT 0,
  stock_qty INTEGER NOT NULL DEFAULT 0,
  reserved_qty INTEGER NOT NULL DEFAULT 0,
  batch_number VARCHAR(80),
  expiry_date DATE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_mp_variant_stock CHECK (stock_qty >= 0 AND reserved_qty >= 0),
  CONSTRAINT chk_mp_variant_price CHECK (price_minor > 0 AND mrp_minor >= price_minor)
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_mp_variants_product_sku ON marketplace_product_variants (product_id, sku);
CREATE INDEX IF NOT EXISTS idx_mp_variants_product ON marketplace_product_variants (product_id);

CREATE TABLE IF NOT EXISTS marketplace_inventory_reservations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  variant_id UUID NOT NULL REFERENCES marketplace_product_variants(id) ON DELETE CASCADE,
  order_id UUID,
  member_id UUID NOT NULL REFERENCES gym_members(id) ON DELETE CASCADE,
  qty INTEGER NOT NULL,
  status VARCHAR(32) NOT NULL DEFAULT 'HELD',
  expires_at TIMESTAMPTZ NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_mp_res_qty CHECK (qty > 0),
  CONSTRAINT chk_mp_res_status CHECK (status IN ('HELD', 'VERIFICATION_HOLD', 'COMMITTED', 'RELEASED', 'EXPIRED'))
);
CREATE INDEX IF NOT EXISTS idx_mp_res_variant_status ON marketplace_inventory_reservations (variant_id, status);
CREATE INDEX IF NOT EXISTS idx_mp_res_expires ON marketplace_inventory_reservations (expires_at);

CREATE TABLE IF NOT EXISTS marketplace_moderation_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_type VARCHAR(32) NOT NULL,
  entity_id UUID NOT NULL,
  action VARCHAR(40) NOT NULL,
  reason TEXT,
  flags_triggered JSONB NOT NULL DEFAULT '[]'::jsonb,
  actor_admin_id UUID,
  actor_type VARCHAR(32) NOT NULL DEFAULT 'ADMIN',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_mp_mod_entity ON marketplace_moderation_logs (entity_type, entity_id, created_at DESC);

CREATE TABLE IF NOT EXISTS marketplace_carts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  gym_id UUID NOT NULL REFERENCES gyms(id) ON DELETE CASCADE,
  member_id UUID NOT NULL REFERENCES gym_members(id) ON DELETE CASCADE,
  status VARCHAR(24) NOT NULL DEFAULT 'ACTIVE',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS uidx_mp_active_cart_member ON marketplace_carts (gym_id, member_id) WHERE status = 'ACTIVE';
CREATE INDEX IF NOT EXISTS idx_mp_carts_gym_member ON marketplace_carts (gym_id, member_id, status);

CREATE TABLE IF NOT EXISTS marketplace_cart_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  cart_id UUID NOT NULL REFERENCES marketplace_carts(id) ON DELETE CASCADE,
  variant_id UUID NOT NULL REFERENCES marketplace_product_variants(id) ON DELETE CASCADE,
  qty INTEGER NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_mp_cart_item_qty CHECK (qty > 0)
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_mp_cart_items_unique ON marketplace_cart_items (cart_id, variant_id);

CREATE TABLE IF NOT EXISTS marketplace_orders (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number VARCHAR(48) NOT NULL UNIQUE,
  checkout_group_id UUID NOT NULL,
  gym_id UUID NOT NULL REFERENCES gyms(id) ON DELETE CASCADE,
  member_id UUID NOT NULL REFERENCES gym_members(id) ON DELETE CASCADE,
  seller_id UUID NOT NULL REFERENCES marketplace_sellers(id) ON DELETE RESTRICT,
  fulfilment_mode VARCHAR(32) NOT NULL,
  payment_method VARCHAR(32) NOT NULL,
  status VARCHAR(32) NOT NULL DEFAULT 'PLACED',
  subtotal_minor BIGINT NOT NULL,
  discount_minor BIGINT NOT NULL DEFAULT 0,
  shipping_minor BIGINT NOT NULL DEFAULT 0,
  gst_total_minor BIGINT NOT NULL DEFAULT 0,
  total_minor BIGINT NOT NULL,
  coins_redeemed INTEGER NOT NULL DEFAULT 0,
  coin_discount_minor BIGINT NOT NULL DEFAULT 0,
  streak_discount_minor BIGINT NOT NULL DEFAULT 0,
  xp_earned INTEGER NOT NULL DEFAULT 0,
  coins_earned INTEGER NOT NULL DEFAULT 0,
  commission_bps INTEGER NOT NULL DEFAULT 1000,
  commission_minor BIGINT NOT NULL DEFAULT 0,
  net_seller_payable_minor BIGINT NOT NULL DEFAULT 0,
  pickup_otp_hash VARCHAR(64),
  pickup_otp_last4_hint VARCHAR(4),
  pickup_otp_attempts INTEGER NOT NULL DEFAULT 0,
  pickup_otp_expires_at TIMESTAMPTZ,
  pickup_otp_locked_until TIMESTAMPTZ,
  buyer_name VARCHAR(255) NOT NULL,
  buyer_phone VARCHAR(32) NOT NULL,
  shipping_address_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  buyer_pii_redacted_at TIMESTAMPTZ,
  delivered_at TIMESTAMPTZ,
  return_window_ends_at TIMESTAMPTZ,
  cancelled_reason TEXT,
  invoice_id UUID REFERENCES invoices(id) ON DELETE SET NULL,
  invoice_number VARCHAR(64),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_mp_order_fulfilment CHECK (fulfilment_mode IN ('GYM_PICKUP', 'SELLER_SELF_DELIVERY', 'PLATFORM_COURIER')),
  CONSTRAINT chk_mp_order_payment CHECK (payment_method IN ('PAY_AT_COUNTER', 'COMPANY_UPI', 'COMPANY_BANK_TRANSFER')),
  CONSTRAINT chk_mp_order_status CHECK (status IN (
    'PLACED', 'PAYMENT_UNDER_REVIEW', 'PAID', 'SELLER_ACCEPTED', 'PACKED',
    'READY_FOR_PICKUP', 'SHIPPED', 'DELIVERED', 'RETURN_WINDOW',
    'RETURN_REQUESTED', 'SETTLED', 'CANCELLED', 'REFUNDED'
  ))
);
CREATE INDEX IF NOT EXISTS idx_mp_orders_seller_status ON marketplace_orders (seller_id, status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_mp_orders_member ON marketplace_orders (member_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_mp_orders_checkout_group ON marketplace_orders (checkout_group_id);

CREATE TABLE IF NOT EXISTS marketplace_order_items (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES marketplace_orders(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES marketplace_products(id) ON DELETE RESTRICT,
  variant_id UUID NOT NULL REFERENCES marketplace_product_variants(id) ON DELETE RESTRICT,
  title_snapshot VARCHAR(255) NOT NULL,
  sku_snapshot VARCHAR(80) NOT NULL,
  variant_label_snapshot VARCHAR(120),
  hsn_snapshot VARCHAR(16),
  gst_rate_bps_snapshot INTEGER NOT NULL DEFAULT 1800,
  qty INTEGER NOT NULL,
  unit_price_minor BIGINT NOT NULL,
  tax_minor BIGINT NOT NULL DEFAULT 0,
  line_total_minor BIGINT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_mp_order_items_order ON marketplace_order_items (order_id);

CREATE TABLE IF NOT EXISTS marketplace_shipments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL UNIQUE REFERENCES marketplace_orders(id) ON DELETE CASCADE,
  fulfilment_mode VARCHAR(32) NOT NULL,
  provider VARCHAR(40) NOT NULL DEFAULT 'GYM_COUNTER',
  awb_number VARCHAR(100),
  tracking_url TEXT,
  courier_name VARCHAR(100),
  status VARCHAR(32) NOT NULL DEFAULT 'CREATED',
  proof_of_delivery_url TEXT,
  last_webhook_at TIMESTAMPTZ,
  meta_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_mp_shipments_awb ON marketplace_shipments (awb_number);

CREATE TABLE IF NOT EXISTS marketplace_returns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES marketplace_orders(id) ON DELETE CASCADE,
  member_id UUID NOT NULL REFERENCES gym_members(id) ON DELETE CASCADE,
  reason_code VARCHAR(64) NOT NULL,
  description TEXT,
  evidence_urls_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  status VARCHAR(32) NOT NULL DEFAULT 'REQUESTED',
  refund_amount_minor BIGINT NOT NULL DEFAULT 0,
  refund_utr VARCHAR(64),
  resolution_notes TEXT,
  resolved_by_admin_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_mp_return_status CHECK (status IN ('REQUESTED', 'APPROVED', 'REJECTED', 'PICKUP_SCHEDULED', 'RECEIVED', 'REFUND_PENDING', 'REFUNDED', 'CLOSED'))
);
CREATE INDEX IF NOT EXISTS idx_mp_returns_order ON marketplace_returns (order_id);
CREATE INDEX IF NOT EXISTS idx_mp_returns_status ON marketplace_returns (status);

CREATE TABLE IF NOT EXISTS marketplace_disputes (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES marketplace_orders(id) ON DELETE CASCADE,
  raised_by_actor_type VARCHAR(24) NOT NULL,
  raised_by_id UUID NOT NULL,
  subject VARCHAR(200) NOT NULL,
  description TEXT NOT NULL,
  status VARCHAR(32) NOT NULL DEFAULT 'OPEN',
  resolution_notes TEXT,
  assigned_admin_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_mp_disputes_order ON marketplace_disputes (order_id);
CREATE INDEX IF NOT EXISTS idx_mp_disputes_status ON marketplace_disputes (status);

CREATE TABLE IF NOT EXISTS marketplace_reviews (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id UUID NOT NULL REFERENCES marketplace_orders(id) ON DELETE CASCADE,
  product_id UUID NOT NULL REFERENCES marketplace_products(id) ON DELETE CASCADE,
  member_id UUID NOT NULL REFERENCES gym_members(id) ON DELETE CASCADE,
  rating INTEGER NOT NULL,
  title VARCHAR(120),
  comment TEXT,
  status VARCHAR(24) NOT NULL DEFAULT 'PUBLISHED',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_mp_review_rating CHECK (rating BETWEEN 1 AND 5)
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_mp_reviews_order_product_member ON marketplace_reviews (order_id, product_id, member_id);
CREATE INDEX IF NOT EXISTS idx_mp_reviews_product ON marketplace_reviews (product_id, status);

CREATE TABLE IF NOT EXISTS marketplace_payments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  checkout_group_id UUID NOT NULL,
  member_id UUID NOT NULL REFERENCES gym_members(id) ON DELETE CASCADE,
  gym_id UUID NOT NULL REFERENCES gyms(id) ON DELETE CASCADE,
  payment_method VARCHAR(32) NOT NULL,
  company_account_id UUID,
  company_upi_vpa_snapshot VARCHAR(255),
  amount_minor BIGINT NOT NULL,
  utr_reference VARCHAR(64),
  proof_image_url TEXT,
  payer_name VARCHAR(150),
  status VARCHAR(32) NOT NULL DEFAULT 'AWAITING_UTR',
  rejection_reason TEXT,
  verified_by_admin_id UUID,
  verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_mp_payment_status CHECK (status IN ('AWAITING_UTR', 'UNDER_REVIEW', 'APPROVED', 'REJECTED', 'PAID_AT_COUNTER', 'REFUND_PENDING', 'REFUNDED'))
);
CREATE UNIQUE INDEX IF NOT EXISTS uidx_mp_payments_utr_active
  ON marketplace_payments (UPPER(utr_reference))
  WHERE utr_reference IS NOT NULL AND status <> 'REJECTED';
CREATE INDEX IF NOT EXISTS idx_mp_payments_checkout ON marketplace_payments (checkout_group_id);
CREATE INDEX IF NOT EXISTS idx_mp_payments_status ON marketplace_payments (status, created_at DESC);

CREATE TABLE IF NOT EXISTS marketplace_ledger_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_id UUID NOT NULL REFERENCES marketplace_sellers(id) ON DELETE RESTRICT,
  order_id UUID REFERENCES marketplace_orders(id) ON DELETE SET NULL,
  payout_id UUID,
  entry_type VARCHAR(40) NOT NULL,
  amount_minor BIGINT NOT NULL,
  currency VARCHAR(3) NOT NULL DEFAULT 'INR',
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_mp_ledger_seller ON marketplace_ledger_entries (seller_id, created_at DESC);

CREATE TABLE IF NOT EXISTS marketplace_payouts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_id UUID NOT NULL REFERENCES marketplace_sellers(id) ON DELETE RESTRICT,
  order_id UUID REFERENCES marketplace_orders(id) ON DELETE SET NULL,
  gross_minor BIGINT NOT NULL,
  commission_minor BIGINT NOT NULL,
  tds_tcs_minor BIGINT NOT NULL DEFAULT 0,
  net_payable_minor BIGINT NOT NULL,
  status VARCHAR(32) NOT NULL DEFAULT 'HOLD_RETURN_WINDOW',
  hold_until TIMESTAMPTZ,
  settlement_mode VARCHAR(32),
  destination_masked VARCHAR(120),
  settlement_utr VARCHAR(64),
  failure_reason TEXT,
  initiated_by_admin_id UUID,
  settled_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT chk_mp_payout_status CHECK (status IN ('HOLD_RETURN_WINDOW', 'ELIGIBLE', 'PROCESSING', 'SETTLED', 'FAILED', 'CLAWED_BACK'))
);
CREATE INDEX IF NOT EXISTS idx_mp_payouts_seller_status ON marketplace_payouts (seller_id, status);
CREATE INDEX IF NOT EXISTS idx_mp_payouts_status_hold ON marketplace_payouts (status, hold_until);

CREATE TABLE IF NOT EXISTS marketplace_seller_ad_wallets (
  seller_id UUID PRIMARY KEY REFERENCES marketplace_sellers(id) ON DELETE CASCADE,
  balance_minor BIGINT NOT NULL DEFAULT 0,
  total_spent_minor BIGINT NOT NULL DEFAULT 0,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS marketplace_loyalty_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  gym_id UUID REFERENCES gyms(id) ON DELETE CASCADE,
  xp_per_100_inr INTEGER NOT NULL DEFAULT 10,
  coins_per_100_inr INTEGER NOT NULL DEFAULT 5,
  max_coin_redeem_bps INTEGER NOT NULL DEFAULT 2000,
  streak_discount_tiers_json JSONB NOT NULL DEFAULT '[{"minStreakDays":7,"discountBps":500},{"minStreakDays":30,"discountBps":1000}]'::jsonb,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO marketplace_loyalty_rules (gym_id, xp_per_100_inr, coins_per_100_inr, max_coin_redeem_bps)
SELECT NULL, 10, 5, 2000
WHERE NOT EXISTS (SELECT 1 FROM marketplace_loyalty_rules WHERE gym_id IS NULL);

CREATE TABLE IF NOT EXISTS marketplace_coin_ledger (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  gym_id UUID NOT NULL REFERENCES gyms(id) ON DELETE CASCADE,
  member_id UUID NOT NULL REFERENCES gym_members(id) ON DELETE CASCADE,
  order_id UUID REFERENCES marketplace_orders(id) ON DELETE SET NULL,
  entry_type VARCHAR(24) NOT NULL,
  coins_delta INTEGER NOT NULL,
  reason VARCHAR(120) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_mp_coin_member ON marketplace_coin_ledger (gym_id, member_id, created_at DESC);

CREATE TABLE IF NOT EXISTS marketplace_xp_ledger (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  gym_id UUID NOT NULL REFERENCES gyms(id) ON DELETE CASCADE,
  member_id UUID NOT NULL REFERENCES gym_members(id) ON DELETE CASCADE,
  order_id UUID REFERENCES marketplace_orders(id) ON DELETE SET NULL,
  xp_delta INTEGER NOT NULL,
  reason VARCHAR(120) NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_mp_xp_member ON marketplace_xp_ledger (gym_id, member_id, created_at DESC);
