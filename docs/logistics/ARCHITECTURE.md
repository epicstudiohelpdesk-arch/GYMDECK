# GymDeck Logistics Gateway (GLG) — Architecture

## Overview
GymDeck Logistics Gateway (GLG) is a centralized, provider-independent logistics orchestration module inside the GymDeck Cloud Backend (`backend/services/logistics/`). Mobile clients (Member, Owner) and GymDeck Central never communicate directly with Shiprocket or hold courier credentials.

## Layered Design
1. **Provider Abstraction (`types.ts`, `providerFactory.ts`)**: `LogisticsProvider` interface + `LogisticsProviderRegistry` supporting `SHIPROCKET`, `MOCK_SHIPROCKET`, and future courier providers without changing commerce or mobile code.
2. **Shiprocket Adapter (`shiprocketAdapter.ts`)**: Official Shiprocket REST API (`/v1/external`) with backend-only token caching, 401 refresh, timeout handling, and strict safety gating (`SHIPROCKET_LIVE_BOOKING_ENABLED=false` by default).
3. **Orchestration & Multi-Vendor Splitting (`logisticsGatewayService.ts`)**:
   - Parent `checkoutGroupId` -> Seller Suborder (`marketplace_orders`) -> Independent Shipment (`logistics_shipments`).
   - Durable `logistics_operation_records` idempotency guard to prevent duplicate shipments on network timeout.
   - Multi-pickup-location registry (`seller_pickup_locations`) scoped by `sellerId`.
   - Rate comparison (`LOWEST_COST`, `FASTEST`, `BALANCED`, `MANUAL`) + volumetric weight + minor-unit shipping policy/subsidy breakdown (`shipping_policies`).
4. **Webhooks & Reconciliation (`webhookAndTrackingService.ts`)**:
   - `POST /v1/logistics/webhooks/shiprocket` (and `/api/v1/logistics/webhooks/shiprocket`).
   - Constant-time `x-api-key` validation, raw payload persistence, deduplication (`logistics_webhook_events`), monotonic state-transition guard (`canTransitionShipmentStatus`), and background polling fallback (`startLogisticsReconciliationWorker`).
5. **COD, NDR, RTO & Returns (`codAndReturnsService.ts`)**:
   - Independent COD lifecycle (`COD_PENDING` -> `COD_COLLECTED` -> `COD_REMITTED` -> `COD_RECONCILED` / `COD_DISPUTED`).
   - NDR tracking & resolution; RTO inventory restocking strictly gated on physical inspection.
