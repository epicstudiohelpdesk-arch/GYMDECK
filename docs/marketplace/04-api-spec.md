# 04 — API Specification

> **Conventions:** Base URL `/v1/...`. Auth via Bearer JWT (`owner` / `seller` / `member`) or Central Admin session (`cookie + CSRF + MFA`). Monetary values in **integer paise**. Mutations support `Idempotency-Key` header. Rate limits per IP + actor.

---

## 1. Auth Scopes, Headers & Idempotency

| Group | Auth Middleware | Tenant Scoping & Guard | Rate Limit |
| :--- | :--- | :--- | :--- |
| **Owner (`GYM_OWNER`)** | Existing `ownerAuth` (`users` JWT) | `gymId = req.user.gymId`, `sellerId` owned by `gymId` | `120 req/min` |
| **External Seller (P3)** | New `externalSellerAuth` (`marketplace_seller_accounts` JWT) | `sellerId = req.seller.id`; `gymId` blocked (`403` on gym tables) | `120 req/min` |
| **Member (`MEMBER`)** | Existing `memberAuth` (`member_accounts` JWT) | `buyerMemberId = req.member.gymMemberId`, `buyerGymId = req.member.gymId` | `180 req/min` |
| **Central Admin** | Existing `centralAdminAuth` + MFA + CSRF | Permission check via `central_roles.permissions` + `central_audit_logs` | `200 req/min` |
| **Courier Webhooks** | Raw-body HMAC / Token verify (`app.ts` `rawBody`) | Signature verified against Shiprocket / Delhivery secret | `600 req/min` |

> **Shared Seller Contract:** Routes under `/v1/owner/shop/*` and `/v1/seller/shop/*` share the same controller handlers (`sellerScopeMiddleware` normalizes `sellerId` and `sellerType` from either Owner JWT or P3 External Seller JWT).

---

## 2. Owner & External Seller Endpoints (`/v1/owner/shop/*` & `/v1/seller/shop/*`)

| Method & Path | Purpose | Key Request Fields | Key Response / Side Effects |
| :--- | :--- | :--- | :--- |
| `POST /seller/apply` | Create seller profile ("Become a seller") | `businessName`, `pan`, `gstin?` *(optional)*, `fssaiNumber?`, `fssaiExpiry?`, `payoutUpiVpa?`, `bankBeneficiaryName?`, `bankAccountNumber?`, `ifscCode?`, `pickupAddress` | `201 { sellerId, status: 'APPLIED' }`; encrypts PAN & bank AES-256-GCM |
| `POST /seller/kyc/upload-url` | Request pre-signed S3/R2 upload URL | `docType` (`PAN_CARD` \| `GST_CERT` \| `FSSAI_CERT` \| `CANCELLED_CHEQUE` \| `ID_PROOF`), `mimeType`, `fileSizeBytes` | `200 { uploadUrl, objectKey }`; enforces PDF/JPEG/PNG `<= 5 MB` |
| `POST /seller/kyc/submit` | Attach uploaded KYC docs & submit for review | `documents: [{ docType, objectKey }]` | Validates PAN + Payout UPI/Bank + required docs -> `UNDER_REVIEW` |
| `GET /seller/status` | Poll onboarding & KYC status | — | Returns `status`, `rejectionReason`, masked PAN/bank, `isGymVerified` |
| `POST /products` | Create draft product + variants | `title`, `category`, `brand`, `description`, `ingredients`, `healthClaimsText`, `fssaiLicenseNo?`, `images[]`, `variants[{ sku, flavour, sizeLabel, mrpPaise, sellingPricePaise, gstRateBps, hsnCode, stockQty, batchNumber, expiryDate }]` | `201 { productId, status: 'DRAFT' }` |
| `POST /products/:id/submit` | Submit product for moderation | — | Runs prohibited-item + health-claim + FSSAI guard -> `PENDING_REVIEW` |
| `PATCH /products/:id/variants/:varId` | Update stock, price, batch/expiry | `stockQty?`, `sellingPricePaise?`, `batchNumber?`, `expiryDate?` | Live price/stock updates immediately; title/ingredients re-trigger `PENDING_REVIEW` |
| `GET /orders` | List seller's own orders (`PAID`+) | `?status=&fulfilmentType=&cursor=` | Scoped strictly to `sellerId`; omits member PII for expired/unpaid orders |
| `GET /orders/:id` | Get single order for fulfilment | — | Returns order items + `{ buyerName, buyerPhone, shippingAddressSnapshot }` while active |
| `POST /orders/:id/confirm-counter-pay` | **P1 only:** Owner confirms counter cash paid | `Idempotency-Key` | `PLACED -> PAID`; commits stock, mints receipt, awards XP/coins |
| `POST /orders/:id/accept` | Accept a `PAID` order | — | `PAID -> SELLER_ACCEPTED` |
| `POST /orders/:id/pack` | Mark packed | `batchVerified: true` | `SELLER_ACCEPTED -> PACKED`; if `GYM_PICKUP`, generates OTP for member |
| `POST /orders/:id/dispatch` | Fulfil order (`SELF_DELIVERY` / `PLATFORM_COURIER`) | `provider` (`SELLER_OWN` \| `SHIPROCKET` \| `DELHIVERY`), `customCarrierName?`, `trackingUrl?`, `deliveryEta?` | Calls `ICourierProvider.createShipment` if platform courier, else saves seller tracking -> `SHIPPED` |
| `POST /orders/:id/verify-pickup-otp` | Complete `GYM_PICKUP` handover | `otp` (6 digits) | Verifies `sha256(otp) == pickup_otp_hash` -> `DELIVERED` -> `RETURN_WINDOW` (`+7d`) |
| `POST /orders/:id/mark-self-delivered` | Mark `SELLER_OWN` delivered | `proofObjectKey?`, `receiverNote?` | `SHIPPED -> DELIVERED` -> `RETURN_WINDOW` (`+7d`); notifies member |
| `GET /payouts` | View held (`7d`), eligible & settled payouts | `?status=` | Returns payout summary (`10%` commission deducted) + `settlementUtr` |
| `GET /ads/rate-cards` | Fetch Flat Daily/Weekly & CPC pricing (P3) | — | Returns active `marketplace_ad_rate_cards` + `walletBalancePaise` |
| `POST /ads/campaigns` | Create Sponsored `PRODUCT` Ad (P3) | `productId`, `billingModel` (`FLAT_SLOT` \| `CPC`), `slotPlan?`, `dailyBudgetPaise`, `targetCities[]`, `targetGymIds[]`, `startsAt`, `endsAt` | Debits ad wallet / creates campaign in `central_ad_campaigns` (`PENDING_REVIEW`) |

---

## 3. Member Endpoints (`/v1/member/shop/*`)

| Method & Path | Purpose | Key Request / Query | Key Response / Side Effects |
| :--- | :--- | :--- | :--- |
| `GET /catalog` | Browse & search `LIVE` products | `?q=&category=&scope=GYM|ALL&cursor=` | Local-first ranking: member's `home_gym_id` first, then same city, then wider (P3); interleaves active `MARKETPLACE_PRODUCT_CARD` "Sponsored" items (`<= 1 per 6`) |
| `GET /catalog/:productId` | Product details + variants + reviews | — | Returns seller badge (`Gym Verified`), FSSAI no, ingredients, batch/expiry, ratings |
| `GET /cart` & `POST /cart/items` | Manage shopping cart | `{ variantId, qty }` | Validates `stockQty - reservedQty >= qty` |
| `POST /checkout/preview` | Calculate totals, streak discount, coins | `{ fulfilmentType, deliveryAddress?, applyCoins?: boolean, campaignId? }` | Returns `subtotalPaise`, `streakDiscountPaise`, `coinDiscountPaise` (capped at `10%`), `shippingPaise`, `gstPaise`, `totalPayablePaise` |
| `POST /orders` | Place order & lock inventory (`15m`) | `Idempotency-Key`, `{ paymentMode: 'COMPANY_UPI' \| 'COMPANY_BANK' \| 'PAY_AT_COUNTER', fulfilmentType, shippingAddress?, applyCoins? }` | `201`: locks stock (`HELD`), creates order (`PLACED`), returns **Company UPI VPA / QR payload / UPI Intent URI** (for P2/P3) |
| `POST /orders/:id/submit-utr` | Submit Company UPI UTR & optional screenshot | `utrNumber`, `payerVpa?`, `proofObjectKey?` | Validates unique `utrNumber`, extends stock hold to `24h` (`VERIFICATION_HOLD`), `PLACED -> PAYMENT_UNDER_REVIEW`, queues Admin verification |
| `GET /orders` & `GET /orders/:id` | Track buyer orders, Pickup OTP, Invoice | — | Shows plaintext Pickup OTP (`READY_FOR_PICKUP` only from short-lived reveal or SMS/push), tracking timeline, GST invoice PDF |
| `POST /orders/:id/returns` | Request return within `7 days` | `{ reasonCode, description, evidenceKeys[] }` | Guard `now <= return_window_ends_at`; creates `marketplace_returns` & freezes payout |
| `POST /orders/:id/reviews` | Post verified purchase review | `{ productId, rating, comment }` | Guard `order.status IN ('RETURN_WINDOW', 'SETTLED')` |
| `GET /loyalty` | Fetch XP, coin balance & streak tier | — | Returns `coinBalance`, `xpTotal`, current workout streak & unlocked discount tier |
| `POST /ads/events` | Log `IMPRESSION` or `CLICK` for product ad | `{ campaignId, deliveryId, eventType }` | Increments `impressions`/`clicks`; if `CPC`, atomically debits `cpc_rate_paise` from seller ad wallet (deduplicated per member + hour) |

---

## 4. Central Admin Endpoints (`/v1/central/marketplace/*`)

| Method & Path | Required Permission | Purpose | Side Effects |
| :--- | :--- | :--- | :--- |
| `GET /sellers/queue` & `POST /sellers/:id/{approve\|reject\|suspend}` | `marketplace.sellers.review` | Review seller KYC, PAN, optional GSTIN, FSSAI, payout UPI/Bank | Updates seller status, sets `is_gym_verified`, logs `central_audit_logs`, notifies seller |
| `GET /moderation/queue` & `POST /products/:id/{approve\|reject\|takedown}` | `marketplace.products.moderate` | Review prohibited-word hits, health claims & FSSAI numbers | Updates `LIVE` / `REJECTED` / `TAKEN_DOWN`, inserts `marketplace_moderation_logs` |
| `GET /payments/queue` | `marketplace.payments.verify` | List `SUBMITTED_FOR_REVIEW` Company UPI/Bank UTR submissions | Shows order number, expected `total_payable_paise`, buyer `buyer_utr`, proof image |
| `POST /payments/:id/approve` | `marketplace.payments.verify` | Approve Company UPI payment after verifying bank credit | Marks payment `APPROVED`, order `PAID`, commits inventory, awards XP/coins, **notifies Seller & Buyer** |
| `POST /payments/:id/reject` | `marketplace.payments.verify` | Reject unmatched/invalid UTR | Marks payment `REJECTED`, notifies Buyer to re-submit UTR or cancel |
| `GET /payouts/eligible` & `POST /payouts/batch-settle` | `marketplace.payouts.settle` | Settle net (`90%`) funds to seller's UPI/Bank after `7d` hold | Records `settlement_utr`, marks `SETTLED`, posts immutable ledger debit, notifies seller |
| `POST /returns/:id/resolve` & `POST /refunds/:id/complete` | `marketplace.disputes.resolve` | Resolve return/dispute & record Buyer refund UTR | Credits/debits seller ledger, claws back coins, notifies buyer & seller |
| `PUT /config/loyalty` / `PUT /config/commission` / `PUT /config/flags` / `PUT /config/ad-rates` | `marketplace.config.write` | Configure XP/coins, streak tiers, `10%` commission / `7d` hold, feature flags, Flat/CPC ad rates, Company UPI accounts | Logged in `central_audit_logs` |
| `GET /analytics/overview` | `marketplace.analytics.read` | Funnel (Apply -> Approved -> Listed -> 1st Sale), GMV, 10% Commission, Pending Verification SLA, Ad Revenue (`FLAT_SLOT` vs `CPC`) | Aggregated Central Web dashboard |

---

## 5. Webhook Endpoints (`/v1/webhooks/courier/*`)

| Endpoint | Signature Verification | Idempotency | Actions |
| :--- | :--- | :--- | :--- |
| `POST /v1/webhooks/courier/shiprocket` | Header `x-api-key` / HMAC check over `req.rawBody` | Deduplicate on `(provider, awb_code, event_timestamp, current_status)` | Map Shiprocket status -> `IN_TRANSIT` / `OUT_FOR_DELIVERY` / `DELIVERED` / `RTO`; on `DELIVERED` start **7-day** return window |
| `POST /v1/webhooks/courier/delhivery` | Bearer / HMAC verification over `req.rawBody` | Deduplicate on `(provider, waybill, scan_datetime, status)` | Same unified normalization via `ICourierProvider` |
