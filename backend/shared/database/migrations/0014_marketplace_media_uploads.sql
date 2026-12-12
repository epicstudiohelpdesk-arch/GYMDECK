-- ============================================================================
-- GymDeck Marketplace — Media Assets & Private KYC Storage Metadata (0014)
-- Additive-only migration.
-- ============================================================================

CREATE TABLE IF NOT EXISTS marketplace_media_assets (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_id UUID NOT NULL REFERENCES marketplace_sellers(id) ON DELETE CASCADE,
  product_id UUID REFERENCES marketplace_products(id) ON DELETE SET NULL,
  kyc_doc_id UUID REFERENCES marketplace_seller_kyc(id) ON DELETE SET NULL,
  category VARCHAR(32) NOT NULL,
  storage_key TEXT NOT NULL,
  original_name VARCHAR(255) NOT NULL,
  mime_type VARCHAR(80) NOT NULL,
  file_size_bytes INTEGER NOT NULL DEFAULT 0,
  sha256 VARCHAR(64),
  status VARCHAR(24) NOT NULL DEFAULT 'INITIATED',
  idempotency_key VARCHAR(128),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  completed_at TIMESTAMPTZ,
  CONSTRAINT chk_mp_media_category CHECK (category IN ('PRODUCT_IMAGE', 'KYC_DOCUMENT')),
  CONSTRAINT chk_mp_media_status CHECK (status IN ('INITIATED', 'UPLOADED', 'ATTACHED', 'FAILED', 'DELETED'))
);

CREATE INDEX IF NOT EXISTS idx_mp_media_seller ON marketplace_media_assets (seller_id, category, status);
CREATE UNIQUE INDEX IF NOT EXISTS uidx_mp_media_seller_idem
  ON marketplace_media_assets (seller_id, idempotency_key)
  WHERE idempotency_key IS NOT NULL;
