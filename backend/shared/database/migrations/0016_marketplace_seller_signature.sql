-- Add seller e-signature storage (Draw SVG paths or Create typed signature)
ALTER TABLE marketplace_sellers
  ADD COLUMN IF NOT EXISTS signature_json JSONB;
