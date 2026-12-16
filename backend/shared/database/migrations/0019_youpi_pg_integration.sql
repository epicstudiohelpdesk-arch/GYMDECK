-- Migration 0019: YouPI-PG Payment Gateway Integration
-- Tracks YouPI payment sessions (for gym invoices and marketplace payments)
-- and idempotent signed webhook events.

CREATE TABLE IF NOT EXISTS youpi_payment_sessions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  gym_id UUID NOT NULL REFERENCES gyms(id) ON DELETE CASCADE,
  target_type VARCHAR(32) NOT NULL,
  target_id UUID NOT NULL,
  order_id VARCHAR(120) NOT NULL,
  youpi_payment_id VARCHAR(120) NOT NULL UNIQUE,
  idempotency_key VARCHAR(160) NOT NULL UNIQUE,
  amount_minor BIGINT NOT NULL,
  currency VARCHAR(8) NOT NULL DEFAULT 'INR',
  method VARCHAR(32) NOT NULL DEFAULT 'UPI',
  status VARCHAR(32) NOT NULL DEFAULT 'INITIATED',
  settlement_state VARCHAR(40) NOT NULL DEFAULT 'NOT_RECONCILED',
  checkout_url TEXT NOT NULL,
  utr VARCHAR(64),
  is_mock BOOLEAN NOT NULL DEFAULT TRUE,
  meta_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_youpi_sessions_target ON youpi_payment_sessions(target_type, target_id);
CREATE INDEX IF NOT EXISTS idx_youpi_sessions_gym ON youpi_payment_sessions(gym_id, created_at);
CREATE INDEX IF NOT EXISTS idx_youpi_sessions_order ON youpi_payment_sessions(order_id);

CREATE TABLE IF NOT EXISTS youpi_webhook_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  event_key VARCHAR(160) NOT NULL,
  youpi_payment_id VARCHAR(120),
  event_name VARCHAR(48) NOT NULL,
  settlement_state VARCHAR(40),
  signature_valid BOOLEAN NOT NULL DEFAULT FALSE,
  processing_status VARCHAR(24) NOT NULL DEFAULT 'RECEIVED',
  error_message TEXT,
  payload_json JSONB NOT NULL,
  received_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  processed_at TIMESTAMPTZ
);
CREATE UNIQUE INDEX IF NOT EXISTS idx_youpi_webhook_event_key ON youpi_webhook_events(event_key);
CREATE INDEX IF NOT EXISTS idx_youpi_webhook_payment ON youpi_webhook_events(youpi_payment_id);
