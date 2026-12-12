# 08 — Phased Implementation Roadmap, Rollout & Test Strategy

---

## 1. Phase Breakdown & Milestones

### Phase 1 (P1): Own-Gym Stock, Own-Gym Members & Counter Pickup / Pay-at-Counter

| ID | Milestone | Dependencies | Effort | Deliverables |
| :--- | :--- | :--- | :---: | :--- |
| **P1-M1** | Additive DB Migrations & Core Domain Scaffolding | None | **M** | Drizzle schemas (`marketplace_*` operational + `marketplace_feature_flags` / `central_company_bank_accounts` central) |
| **P1-M2** | Seller Onboarding + Private KYC Vault + Central Review Queue | P1-M1 | **M** | Owner App onboarding (PAN, optional GST, FSSAI, UPI/Bank, S3 KYC), Central Web KYC Queue |
| **P1-M3** | Catalog, Variants, Batch/Expiry & Product Moderation | P1-M1, P1-M2 | **M** | Owner App Catalog/Variants, Prohibited/Health-Claims pre-screen, Central Moderation Queue |
| **P1-M4** | Member Shop Browse, Cart & Atomic Stock Reservation | P1-M3 | **L** | Member App Shop Tab + PDP + Cart, `SELECT ... FOR UPDATE` reservation (`15m` TTL) + reaper cron |
| **P1-M5** | P1 Pay-at-Counter, Gym Pickup OTP & Gamification v1 | P1-M4 | **M** | Owner counter cash confirm + 6-digit OTP handover, XP/coin earn & streak discount rules, notifications |

### Phase 2 (P2): Company UPI Verification, Courier Delivery, 10% Commission & 7-Day Payouts

| ID | Milestone | Dependencies | Effort | Deliverables |
| :--- | :--- | :--- | :---: | :--- |
| **P2-M1** | Company UPI Checkout, UTR Submission & Central Verification Desk | P1-M4 | **L** | Member UPI QR/Intent + UTR upload, `VERIFICATION_HOLD` (`24h`), Central Payment Approval -> Seller Notification |
| **P2-M2** | Courier Aggregator Abstraction (`Shiprocket` + `Delhivery`) + Seller Self-Delivery | P1-M5 | **L** | `ICourierProvider` adapters, AWB creation, Seller self-delivery POD flow, raw-body HMAC tracking webhooks |
| **P2-M3** | 7-Day Return Window, Disputes, GST Invoices & Buyer UPI Refunds | P2-M1, P2-M2 | **M** | 7-day return window lock, Central Dispute Desk, GST invoice generator (`seller_gstin_snapshot` optional), refund UTR tracking |
| **P2-M4** | `10%` Commission Engine, Immutable Ledger & Seller UPI/Bank Payouts | P2-M3 | **M** | Hold-release cron, `marketplace_ledger_entries`, Central Payout Settlement Desk + settlement UTR notifications |

### Phase 3 (P3): Dedicated External Seller App, Cross-Gym Marketplace & Sponsored Product Ads

| ID | Milestone | Dependencies | Effort | Deliverables |
| :--- | :--- | :--- | :---: | :--- |
| **P3-M1** | Dedicated External Seller App (`apps/seller-mobile`) & Auth Realm | P2-M4 | **L** | Separate `marketplace_seller_accounts` auth, isolated supplier app for onboarding, catalog, dispatch & payouts |
| **P3-M2** | Cross-Gym Marketplace Discovery & Geo-Ranked Search | P3-M1 | **M** | Enable `shop.cross_gym_browse`, local-first city + gym ranking (`Home Gym -> City -> National`), verified reviews |
| **P3-M3** | Sponsored `PRODUCT` Ad Manager (`FLAT_SLOT` Daily/Weekly + `CPC`) | P3-M2 | **L** | `MARKETPLACE_PRODUCT_CARD` template in `central_ad_campaigns`, dual rate cards, prepaid ad wallet, impression/click/order analytics |
| **P3-M4** | Central Marketplace Funnel & Revenue Analytics | P3-M3 | **S** | Funnel (`Applied -> Approved -> LIVE -> 1st Sale`), GMV, 10% commission, UPI verification SLA, Ad revenue dashboard |

---

## 2. Rollout Strategy

| Gate | Strategy |
| :--- | :--- |
| **P1 Beta (Gyms 1–5)** | Enable `shop.enabled` per pilot gym via `marketplace_feature_flags`; monitor OTP handover, stock locks, and moderation SLA for 14 days. |
| **P2 Canary (`shop.company_upi_checkout`)** | Enable Company UPI checkout & `ICourierProvider` for pilot gyms after bank/RBI legal review (`07-security-compliance.md`); track Admin UTR verification SLA (`< 2 hours`). |
| **P3 Staged Launch** | Enable `shop.external_suppliers` for curated nutrition/gear brands first, then turn on `shop.cross_gym_browse` and `shop.sponsored_ads` per city. |

---

## 3. Test Strategy

| Layer | Mandatory Test Suites |
| :--- | :--- |
| **Unit Tests** | Commission (`10%`), coin cap (`10%`), streak discount math, paise rounding, prohibited-item & health-claims filters, OTP hash comparison |
| **Concurrency / Integration** | Simultaneous checkouts racing on `stock_qty = 1` (must succeed once, fail cleanly once); TTL expiry releasing `HELD` -> `RELEASED`; duplicate `Idempotency-Key` & duplicate `buyer_utr` rejection |
| **State Machine & Auth** | Every invalid state transition returns `409 Conflict`; External Seller JWT attempting `/v1/owner/*` or `gym_members` returns `403 Forbidden`; Buyer requesting return at `delivered_at + 7d + 1s` returns `422` |
| **Webhook & E2E** | Invalid Shiprocket/Delhivery webhook HMAC returns `401`; replay of same courier event is no-op; full Screen -> API -> DB -> Notification trace across Member, Owner, Seller, and Central Web |
