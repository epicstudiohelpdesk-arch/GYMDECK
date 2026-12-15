-- ============================================================================
-- GymDeck Marketplace — High-Throughput Storefront & Moderation Indexes (0017)
-- Additive-only performance optimization indexes.
-- ============================================================================

CREATE INDEX IF NOT EXISTS idx_mp_products_live_updated
  ON marketplace_products (status, updated_at DESC)
  WHERE status IN ('LIVE', 'OUT_OF_STOCK');

CREATE INDEX IF NOT EXISTS idx_mp_products_moderation_updated
  ON marketplace_products (status, updated_at DESC);

CREATE INDEX IF NOT EXISTS idx_mp_variants_product_active_price
  ON marketplace_product_variants (product_id, is_active, price_minor)
  WHERE is_active = TRUE;

CREATE INDEX IF NOT EXISTS idx_mp_sellers_status_created
  ON marketplace_sellers (status, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_mp_orders_seller_created
  ON marketplace_orders (seller_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_mp_orders_member_created
  ON marketplace_orders (member_id, created_at DESC);
