# Shiprocket Integration & Local HTTPS Webhook Tunnel Setup

## 1. Environment Configuration (`backend/.env`)
Configure credentials strictly in `backend/.env` (never commit real secrets to Git):

```env
SHIPROCKET_ENABLED=true
SHIPROCKET_API_BASE_URL=https://apiv2.shiprocket.in/v1/external
SHIPROCKET_EMAIL=<your-shiprocket-api-user-email>
SHIPROCKET_PASSWORD=<your-shiprocket-api-user-password>
SHIPROCKET_WEBHOOK_SECRET=<generate-32-char-random-secret>
SHIPROCKET_MODE=sandbox
SHIPROCKET_LIVE_BOOKING_ENABLED=false
LOGISTICS_RECONCILIATION_INTERVAL_MS=120000
```

> **Safety Gate:** Keep `SHIPROCKET_LIVE_BOOKING_ENABLED=false` during local development so real paid shipments, AWBs, and pickups are not created without explicit authorization. Authentication, pickup-location retrieval, PIN serviceability, and rate quotes run against the live Shiprocket API when `SHIPROCKET_ENABLED=true`.

## 2. Local HTTPS Tunnel for Webhook Testing
Shiprocket requires a publicly reachable HTTPS endpoint for tracking webhooks:

1. Start the GymDeck backend locally on port `3001`:
   ```bash
   cd backend && pnpm dev
   ```
2. Start an HTTPS tunnel (Cloudflare Tunnel or ngrok):
   ```bash
   # Option A: Cloudflare Tunnel (no account required for quick trycloudflare URL)
   cloudflared tunnel --url http://localhost:3001

   # Option B: ngrok
   ngrok http 3001
   ```
3. Configure the Shiprocket Webhook URL in the Shiprocket Dashboard (`Settings -> API -> Webhooks`):
   - **Webhook URL:** `https://<your-tunnel-domain>/api/v1/logistics/webhooks/shiprocket`
   - **Security Header (`x-api-key`):** Exact value of `SHIPROCKET_WEBHOOK_SECRET`
4. Verify locally with `curl`:
   ```bash
   curl -X POST https://<your-tunnel-domain>/api/v1/logistics/webhooks/shiprocket \
     -H "Content-Type: application/json" \
     -H "x-api-key: $SHIPROCKET_WEBHOOK_SECRET" \
     -d '{"awb":"MOCKAWB123","current_status":"In Transit","current_status_id":18}'
   ```
