# 00 — Codebase Audit, Decisions & Assumptions

> **Stage:** Design Only (no implementation code modified).  
> **Scope:** Seller Marketplace ("Shop") across Owner Mobile (`owner-mobile`), Member Mobile (`member-mobile`), External Supplier App (Phase 3), Central Web Console (`central-web`), and Cloud Backend (`backend`).

---

## 1. Existing System Audit & Reusable Assets

| Layer | Verified Stack & Location | Reusable Assets (Do Not Duplicate) | Gaps for Marketplace |
| :--- | :--- | :--- | :--- |
| **Owner Mobile** | React Native `0.88.1` + Expo `~58` + Expo Router, Zustand, React Query, `op-sqlite`, MMKV (`apps/owner-mobile/`) | `InPlaceInventoryView.tsx` (local catalog UI), `MemberShopOrdersHub.tsx` (local MMKV orders scaffold), `FinancePayFeesStudio.tsx` | Needs cloud seller KYC, moderation status, manual UPI/UTR payout tracking, order acceptance & handover OTP |
| **Member Mobile** | React Native `0.88.1` + Expo `~58` + Expo Router, Zustand, React Query, MMKV (`apps/member-mobile/`) | Tabs (`index`, `workouts`, `check-in`, `membership`, `profile`), `fitnessMilestones` & workout logs | Needs `Shop` tab, company UPI QR/intent checkout + UTR submission, XP/coin wallet, returns & reviews |
| **External Seller App (P3)** | React Native / Expo app (`apps/seller-mobile/`, Phase 3 dedicated app for outside suppliers) | Shares `@gymdeck/*` API client, Zod contracts, and auth patterns | Dedicated onboarding, catalog, self-delivery/courier dispatch, payout & ads manager views |
| **Central Web** | React `19` + Vite `6` + TypeScript + Tailwind (`apps/central-web/`) | `AdvertisementStudioPage.tsx`, `ConsentPrivacyPage.tsx`, `GymRegistryPage.tsx`, `OwnerRegistryPage.tsx`, MFA-protected RBAC (`centralRoles`, `centralAdminUsers`) | Needs Seller KYC Review, Product Moderation, **Company UPI Payment Verification Queue**, Order/Dispute Desk, Manual/Batch Seller Payout Desk, Sponsored Ad Slot/CPC Billing, Marketplace Analytics |
| **Operational DB** | PostgreSQL + Drizzle ORM (`backend/shared/database/schema/`) | `gyms`, `users`, `gymMembers`, `memberAccounts`, `gymPaymentAccounts` (AES-256 bank enc), `gymPaymentSettings` (GSTIN/placeOfSupply), `invoices` (integer paise), `memberDocuments` (S3/R2 keys), `domainEvents`, `notifications`, `auditLogs` | Needs additive `marketplace_*` tables (`marketplace_sellers` incl. UPI/bank, products/variants, inventory reservations, carts, orders, company-UPI payments, settlements, shipments, returns/disputes, XP/coins) |
| **Central DB** | PostgreSQL + Drizzle ORM (`backend/shared/central-database/schema/`) | `centralGymRegistry`, `centralOwnerAccounts`, `centralOwnerGymLinks`, `centralMemberDirectory`, `centralMemberConsents` (DPDP), `centralAdTemplates`, `centralPromotionalPlacements`, `centralAdCreatives`, `centralAdCampaigns`, `centralAuditLogs`, `centralPromotionalDeliveries` | Needs `MARKETPLACE_PRODUCT_CARD` template, sponsored campaign billing (`FLAT_SLOT` + `CPC`), company UPI receiving account config, feature flags & commission rules |
| **Backend Gateway** | Express `4.19` + TypeScript (`backend/gateway/src/`) | Helmet, CORS (separate `/v1/central/*` policy), `rawBody` webhook HMAC verification, `Idempotency-Key` support, `domainEvents` outbox workers | Needs `/v1/owner/shop/*`, `/v1/seller/shop/*` (P3 external), `/v1/member/shop/*`, `/v1/central/marketplace/*`, `/v1/webhooks/courier/*` |

---

## 2. Locked Business Decisions (From Stakeholder Review)

| Topic | Locked Decision | Design Implication |
| :--- | :--- | :--- |
| **Payments & Collection** | **Custom Company UPI / Bank Settlement** (NO Razorpay Route or Cashfree Easy Split). Buyers pay into Platform/Company UPI or Bank account; Sellers register their own UPI VPA and/or Bank Account during onboarding. | Checkout displays Company UPI QR / UPI Intent; buyer submits UTR / transaction ref (+ optional payment proof screenshot); Central Admin verifies bank credit & approves payment -> notifies Seller -> settles to Seller UPI/Bank after hold window. |
| **External Suppliers (P3)** | **Separate dedicated External Seller App** (`apps/seller-mobile`) for non-gym suppliers. | Dedicated seller auth table/realm (`marketplace_seller_accounts`) alongside Gym Owner auth (`users`), sharing one unified `/v1/seller/*` & `/v1/owner/shop/*` seller contract. |
| **GSTIN Requirement** | **Optional** at seller onboarding. If provided, stored and printed on tax invoices; if omitted, seller proceeds normally. *(Needs legal review)* | `marketplace_sellers.gstin` is nullable. GST/TCS handling branches cleanly on `gstin IS NOT NULL` *(legal review required for inter-state & e-commerce GST/TCS exemptions)*. |
| **Commission & Return Window** | **10% default platform commission** (`1000 bps`); **7-day return window** post-delivery before seller payout becomes eligible. | Seed `marketplace_commission_rules` with `commission_bps = 1000`, `hold_days = 7`. |
| **Delivery Modes** | Three options: (1) **Gym Counter Pickup** (OTP), (2) **Seller Self-Delivery** (seller's own delivery format & proof), (3) **Platform Courier (Delhivery / Shiprocket)** operated from platform side. | `marketplace_shipments.provider` supports `GYM_COUNTER`, `SELLER_OWN`, `SHIPROCKET`, `DELHIVERY`. |
| **Sponsored Ads Billing (P3)** | Support **both** **Flat Daily/Weekly Slot Fee** (`FLAT_SLOT`) AND **CPC** (`CPC`) at different configurable price schedules. | `central_ad_campaigns` extended via `marketplace_sponsored_campaigns` with `billing_model` (`FLAT_SLOT` \| `CPC`), prepaid seller ad wallet, and click throttling. |

---

## 3. Remaining Non-Blocking Assumptions

| Area | Assumption | Override Mechanism |
| :--- | :--- | :--- |
| **P1 Pay-at-Counter Commission** | In Phase 1 `PAY_AT_COUNTER` (cash/UPI directly at gym desk, never touching Company UPI), platform commission is **0%** so gyms adopt Shop friction-free; `10%` applies to all **Company UPI / Online** orders in P2+. | Overridable per gym/phase in `marketplace_commission_rules` |
| **Return Shipping Allocation** | Seller bears reverse-courier cost when return reason is `DAMAGED`, `WRONG_ITEM`, `EXPIRED`, or `MISSING_ITEM`; buyer or configurable deduction applies for `CHANGED_MIND` *(Needs legal review under Consumer Protection E-Commerce Rules)*. | Configurable return policy flags in Central DB |
| **Currency & Precision** | All money stored in **integer minor units (paise, `BIGINT`)** matching existing `invoices` / Payments V2. | Fixed invariant |
| **Payment Verification SLA** | While buyer submits UTR (`PAYMENT_UNDER_REVIEW`), stock reservation extends from `15 min` (`HELD`) to `24 hours` (`VERIFICATION_HOLD`) so admin verification does not lose stock to another buyer. | Auto-expires only if rejected or SLA breached + grace |
| **Object Storage** | Private S3 / Cloudflare R2 buckets for KYC docs, payment proof screenshots, and product media via time-limited pre-signed URLs. | Env config |
| **Gamification Currency** | `1 Coin = ₹1` discount; max `10%` (`1000 bps`) of order subtotal redeemable per order; streak discounts funded by platform marketing budget unless seller opts in. | `marketplace_loyalty_rules` table in Central Web |
