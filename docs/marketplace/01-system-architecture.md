# 01 — System Architecture

## 1. Context Diagram (Actors, Apps & External Systems)

```mermaid
flowchart LR
    M["Member Mobile App\n(Expo / RN — Buyer)"] -->|"HTTPS JSON + JWT"| GW["Cloud Backend Gateway\n(Express + TypeScript)"]
    O["Owner Mobile App\n(Expo / RN — Gym Seller)"] -->|"HTTPS JSON + JWT"| GW
    ES["External Seller App\n(Expo / RN — P3 Outside Seller)"] -->|"HTTPS JSON + JWT"| GW
    CW["Central Web Console\n(React + Vite — Admin & Payment Desk)"] -->|"HTTPS JSON + Admin JWT + MFA + CSRF"| GW

    GW -->|"Drizzle ORM"| OPDB[("Operational PostgreSQL\ngyms, users, gym_members,\npayments, marketplace_*")]
    GW -->|"Drizzle ORM"| CDB[("Central PostgreSQL\ncentral_gym_registry,\ncentral_ad_campaigns, consents")]
    GW -->|"Pre-signed URLs"| OBJ[("Private S3 / R2\nKYC, Payment Proofs & Media")]

    M -.->|"UPI Intent / Scan & Pay"| CO_UPI["Company UPI / Bank Account\n(No Split PG Needed)"]
    CW -->|"Manual / Batch Payout\nto Seller UPI / Bank"| CO_UPI
    GW <-->|"AWB + Tracking Webhooks"| COUR["Platform Courier Aggregator\n(Shiprocket / Delhivery)"]
    GW -->|"Push / Email / WhatsApp"| NOTIF["Notification Dispatchers\n(Expo Push, Brevo/Postal, OpenWA)"]
```

---

## 2. Container & Service Boundaries

| Container / Module | Location in Repo | Responsibility | Data Stores Owned / Accessed |
| :--- | :--- | :--- | :--- |
| **Gateway API** | `backend/gateway/src/routes/` | Auth (Member, Owner, P3 Seller, Central Admin), RBAC, `gym_id` tenant isolation, rate limits, `Idempotency-Key`, raw-body courier HMAC verification | Routes requests to Domain Services |
| **Seller & KYC Service** | `backend/services/marketplace/sellerService.ts` *(new)* | Onboarding state machine, encrypted PAN/bank (`AES-256-GCM`), optional GSTIN, FSSAI verification, Seller UPI VPA, Central approval/suspension | `marketplace_sellers`, `marketplace_seller_accounts`, `marketplace_seller_kyc` |
| **Catalog & Moderation Service** | `backend/services/marketplace/catalogService.ts` *(new)* | Products, variants, batch/expiry, prohibited-items keyword blocker & health-claims check, Central Web moderation queue | `marketplace_products`, `marketplace_product_variants`, `marketplace_moderation_logs` |
| **Shop & Ranking Service** | `backend/services/marketplace/shopService.ts` *(new)* | Member browse, search, filters, local-first ranking (`own gym -> same city -> wider marketplace`), cart management | `marketplace_products`, `marketplace_carts`, `marketplace_cart_items` |
| **Order & Inventory Service** | `backend/services/marketplace/orderService.ts` *(new)* | Atomic stock reservation (`SELECT ... FOR UPDATE`), per-seller order split, `10%` commission / GST / coin / streak calc, OTP generation for pickup | `marketplace_orders`, `marketplace_order_items`, `marketplace_inventory_reservations` |
| **Company UPI Payment & Payout Service** | `backend/services/marketplace/settlementService.ts` *(new)* | Company UPI intent/QR payload generation, UTR/proof submission, Central Admin verification & approval, `7-day` return hold ledger, Seller payout batching & UTR recording | `marketplace_payments`, `marketplace_ledger_entries`, `marketplace_payouts`, `central_company_bank_accounts` |
| **Fulfilment & Courier Service** | `backend/services/marketplace/fulfilmentService.ts` *(new)* | Gym counter pickup OTP verify, Seller self-delivery tracking/POD, Platform `ICourierProvider` (Shiprocket / Delhivery) AWB & tracking webhooks, returns & disputes | `marketplace_shipments`, `marketplace_returns`, `marketplace_disputes` |
| **Gamification Service** | `backend/services/marketplace/loyaltyService.ts` *(new)* | Central-configurable XP/coin earn & burn rules, workout streak discounts, `Gym-Verified Seller` badge | `marketplace_loyalty_rules`, `marketplace_coin_ledger`, `marketplace_xp_ledger` |
| **Ad Manager Extension** | `backend/services/central/promotionsService.ts` *(extend)* | `MARKETPLACE_PRODUCT_CARD` template, sponsored product campaigns (`FLAT_SLOT` + `CPC`), city/gym targeting, seller ad wallet & click billing | `central_ad_templates`, `central_ad_campaigns`, `marketplace_sponsored_campaigns`, `central_ad_events` |
| **Outbox & Cron Workers** | `backend/workers/` *(extend)* | `domainEvents` dispatcher (seller payment-approved alerts, push/email/in-app, reservation TTL reaper, `7-day` hold-to-eligible cron) | `domain_events`, `notifications` |

---

## 3. Core Architectural Decisions (ADRs)

| Decision | Alternatives Considered | Choice & Why |
| :--- | :--- | :--- |
| **Company UPI / Bank Custody + Admin Verification** | (A) Razorpay Route / Cashfree Easy Split<br>(B) Direct Company UPI QR/Intent + Admin UTR verification + Payout Ledger | **(B) Company UPI + Admin Verification.** Eliminates PG Route onboarding delays and per-split gateway fees; gives central team 100% control to verify funds received in company bank before notifying sellers and releasing net `90%` payouts after `7d`. |
| **Courier Aggregator Abstraction** | (A) Single hardcoded Shiprocket API<br>(B) `ICourierProvider` adapter (Shiprocket + Delhivery) + `SELLER_OWN` mode | **(B) Provider adapter + Seller Self-Delivery.** Gives sellers full freedom to deliver via their own network in P1/P2/P3 while letting the platform dispatch Delhivery/Shiprocket AWBs from Central/Owner tools. |
| **Separate P3 External Seller App Auth Realm** | (A) Put outside suppliers into `users` table with fake `gym_id`<br>(B) Dedicated `marketplace_seller_accounts` table for external sellers + unified seller token claims | **(B) Dedicated external seller realm.** Avoids polluting `users.gym_id NOT NULL` FK constraint and prevents outside suppliers from ever touching gym management endpoints. |
| **Hybrid Inventory Lock (`HELD` -> `VERIFICATION_HOLD` -> `COMMITTED`)** | (A) Decrement only after Admin approves UPI payment<br>(B) Lock stock at order placement (`15m` `HELD`), extend to `VERIFICATION_HOLD` (`24h`) when UTR submitted, commit on Admin `PAID` | **(B) Two-stage hold.** Prevents overselling during both checkout AND manual UPI verification wait time without permanently locking stock on abandoned carts. |
| **Dual Sponsored Ad Billing (`FLAT_SLOT` + `CPC`)** | (A) Flat fee only<br>(B) Support both `FLAT_SLOT` (daily/weekly rate card) and `CPC` (prepaid wallet deduct per unique click) | **(B) Dual model.** Uses existing `central_ad_campaigns` schedule/delivery tables while tracking separate `FLAT_SLOT` invoices vs `CPC` micro-debits in `marketplace_sponsored_campaigns`. |
| **Additive Dual-DB Boundary** | (A) Merge Central and Operational DBs<br>(B) Keep existing split; operational `marketplace_*` tables live in Operational DB; central ads, commission rules, feature flags, and verification audit live in Central DB | **(B) Preserve existing boundary.** Matches existing architecture (`backend/shared/database` vs `backend/shared/central-database`) with zero breaking changes. |

---

## 4. Phased Feature Flag Matrix

| Flag Key | Scope | P1 Default | P2 Default | P3 Default | Behavior Controlled |
| :--- | :--- | :---: | :---: | :---: | :--- |
| `shop.enabled` | Global / Gym | `true` | `true` | `true` | Enables Shop in Member App & Seller Dashboard in Owner App |
| `shop.company_upi_checkout` | Global / Gym | `false` | `true` | `true` | Enables Company UPI QR/Intent + UTR verification flow (when `false`, only `PAY_AT_COUNTER` in P1) |
| `shop.courier_delivery` | Global / Gym | `false` | `true` | `true` | Enables Platform Courier (Delhivery / Shiprocket) alongside `GYM_PICKUP` & `SELLER_SELF_DELIVERY` |
| `shop.cross_gym_browse` | Global | `false` | `false` | `true` | Enables members to browse sellers outside their home gym |
| `shop.external_suppliers` | Global | `false` | `false` | `true` | Activates dedicated External Seller App onboarding & cross-gym supply |
| `shop.sponsored_ads` | Global / Gym | `false` | `false` | `true` | Renders `MARKETPLACE_PRODUCT_CARD` "Sponsored" slots in Member App |

---

## 5. Official Third-Party Docs to Verify Before Implementation

- **NPCI UPI Linking / Intent Specification (for Company UPI QR/Intent URIs):** https://www.npci.org.in/what-we-do/upi/product-overview
- **Shiprocket API (Auth, Orders, AWB, Tracking Webhooks):** https://apidocs.shiprocket.in/
- **Delhivery B2C Express API (Waybill, Pickup Request, Tracking Webhooks):** https://one.delhivery.com/developer-portal/
- **Expo Push Notifications & FCM/APNs:** https://docs.expo.dev/push-notifications/overview/
