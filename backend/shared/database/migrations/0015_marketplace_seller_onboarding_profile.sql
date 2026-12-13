-- GymDeck Seller Onboarding Profile Persistence
-- Adds structured business profile, storefront media URLs, address, fulfilment preferences, and agreement timestamp to marketplace_sellers.

ALTER TABLE marketplace_sellers
  ADD COLUMN IF NOT EXISTS business_type VARCHAR(80),
  ADD COLUMN IF NOT EXISTS owner_name VARCHAR(150),
  ADD COLUMN IF NOT EXISTS business_email VARCHAR(255),
  ADD COLUMN IF NOT EXISTS registered_mobile VARCHAR(32),
  ADD COLUMN IF NOT EXISTS categories_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS store_logo_url TEXT,
  ADD COLUMN IF NOT EXISTS store_banner_url TEXT,
  ADD COLUMN IF NOT EXISTS store_description TEXT,
  ADD COLUMN IF NOT EXISTS store_contact_number VARCHAR(32),
  ADD COLUMN IF NOT EXISTS support_email VARCHAR(255),
  ADD COLUMN IF NOT EXISTS operating_hours VARCHAR(150),
  ADD COLUMN IF NOT EXISTS country VARCHAR(80) NOT NULL DEFAULT 'India',
  ADD COLUMN IF NOT EXISTS address_line TEXT,
  ADD COLUMN IF NOT EXISTS landmark VARCHAR(255),
  ADD COLUMN IF NOT EXISTS fulfilment_prefs_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  ADD COLUMN IF NOT EXISTS agreements_accepted_at TIMESTAMPTZ;
