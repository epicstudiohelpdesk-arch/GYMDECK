# YouPI-PG Payment Gateway Integration

## Architecture Overview
GymDeck integrates **YouPI-PG** (`/api/v1/payments`) as a backend-only payment gateway alongside Direct UPI / Bank Transfer, preserving GymDeck's database-authoritative amounts and YouPI-PG's settlement invariants.

## Environment Variables (`backend/.env`)
```env
YOUPI_ENABLED=false
YOUPI_API_URL=http://127.0.0.1:6100
YOUPI_MERCHANT_ID=
YOUPI_MERCHANT_API_KEY=
YOUPI_WEBHOOK_SECRET=
YOUPI_RETURN_URL=http://localhost:5173/checkout/complete
YOUPI_MODE=mock
```

- Keep `YOUPI_MERCHANT_API_KEY` and `YOUPI_WEBHOOK_SECRET` strictly on the backend.
- Configure `YOUPI_ALLOWED_RETURN_ORIGINS` on YouPI-PG to match `YOUPI_RETURN_URL`'s origin.

## Endpoints
- **Create Checkout Session:** `POST /v1/payments/youpi/sessions` (`targetType: 'INVOICE' | 'MARKETPLACE_PAYMENT'`, `targetId`, `method`)
- **Poll/Sync Session Status:** `GET /v1/payments/youpi/sessions/:youpiPaymentId`
- **Signed Webhook Ingress:** `POST /v1/webhooks/youpi` (verifies `x-gateway-signature: sha256=<hex>` over raw request bytes)
- **Central Control Plane:** `GET /v1/central/youpi/overview`, `POST /v1/central/youpi/health-check`

## Settlement Invariant
- `OBSERVED_SUCCESS`: Bank alert matched (`settlementState: NOT_RECONCILED`). Recorded on `youpi_payment_sessions` **without** marking the order/invoice as bank-settled.
- `MANUAL_REVIEW`: Customer submitted UTR or ambiguous match; flagged `UNDER_REVIEW` for admin review.
- `RECONCILED` (`settlementState: RECONCILED`): Bank statement CSV matched; authoritatively marks the linked `marketplace_payments` (`VERIFIED`) + `marketplace_orders` (`PAID`) or `invoices` (`PAID`).
