-- Migration 0020: Expand marketplace_orders payment methods for YouPI-PG Instant UPI & COD
ALTER TABLE marketplace_orders
  DROP CONSTRAINT IF EXISTS chk_mp_order_payment;

ALTER TABLE marketplace_orders
  ADD CONSTRAINT chk_mp_order_payment
  CHECK (payment_method IN ('PAY_AT_COUNTER', 'COMPANY_UPI', 'COMPANY_BANK_TRANSFER', 'YOUPI_UPI', 'COD'));
