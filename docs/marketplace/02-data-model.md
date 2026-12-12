# 02 — Data Model & Tenancy (Additive Migrations Only)

> **Invariant:** Reuse existing `gyms`, `users`, `gym_members`, `member_accounts`, `gym_payment_accounts`, `gym_payment_settings`, `invoices`, `member_documents`, `domain_events`, `notifications`, `audit_logs`, and `central_ad_*` tables. All monetary columns use integer minor units (`BIGINT` paise).

---

## 1. Entity-Relationship Diagram

```mermaid
erDiagram
    gyms ||--o| marketplace_sellers : "links if GYM_OWNER"
    users ||--o| marketplace_sellers : "owner_user_id"
    marketplace_seller_accounts ||--o| marketplace_sellers : "links if P3 EXTERNAL"
    marketplace_sellers ||--o{ marketplace_seller_kyc : "KYC uploads"
    marketplace_sellers ||--o{ marketplace_products : "catalog"
    marketplace_products ||--|{ marketplace_product_variants : "variants / batch / expiry"
    marketplace_product_variants ||--o{ marketplace_inventory_reservations : "stock lock"

    gym_members ||--|| marketplace_carts : "cart"
    marketplace_carts ||--o{ marketplace_cart_items : "items"
    marketplace_product_variants ||--o{ marketplace_cart_items : "variant"

    gym_members ||--o{ marketplace_orders : "buys"
    marketplace_sellers ||--o{ marketplace_orders : "fulfils"
    marketplace_orders ||--|{ marketplace_order_items : "order lines"
    marketplace_orders ||--o{ marketplace_payments : "Company UPI UTR / Counter"
    marketplace_orders ||--o| marketplace_shipments : "Pickup / Self / Courier"
    marketplace_orders ||--o{ marketplace_returns : "7d returns"
    marketplace_orders ||--o{ marketplace_disputes : "disputes"
    marketplace_orders ||--o{ marketplace_ledger_entries : "immutable ledger"
    marketplace_sellers ||--o{ marketplace_payouts : "payout batches"

    gym_members ||--o{ marketplace_coin_ledger : "coins"
    gym_members ||--o{ marketplace_xp_ledger : "XP"
    marketplace_products ||--o{ marketplace_reviews : "verified ratings"
    central_ad_campaigns ||--o| marketplace_sponsored_campaigns : "Product Ad billing"
```

---

## 2. Operational DB Tables (`backend/shared/database/schema/marketplace.ts`)

### A. Seller & KYC Domain

| Table | Key Columns & Types | Links / Constraints | Indexes & Notes |
| :--- | :--- | :--- | :--- |
| `marketplace_sellers` | `id` (uuid PK), `seller_type` (`GYM_OWNER` \| `EXTERNAL_SUPPLIER`), `gym_id` (uuid nullable FK), `owner_user_id` (uuid nullable FK), `external_account_id` (uuid nullable FK), `business_name` (varchar), `pan_enc` (text), `pan_last4` (varchar(4)), `gstin` (varchar(15) **nullable — optional**), `fssai_number` (varchar(32) nullable), `fssai_expiry` (date nullable), `payout_upi_vpa` (varchar(255) nullable), `bank_beneficiary_name` (varchar(255) nullable), `bank_account_enc` (text nullable), `bank_last4` (varchar(4) nullable), `ifsc_code` (varchar(16) nullable), `status` (varchar(32)), `is_gym_verified` (bool), `pickup_address` (jsonb), `commission_bps_override` (int nullable), `reviewed_by_admin_id` (uuid), `rejection_reason` (text) | `gym_id -> gyms.id`; `owner_user_id -> users.id`; `CHECK (payout_upi_vpa IS NOT NULL OR bank_account_enc IS NOT NULL)` before `UNDER_REVIEW` | `idx_msellers_gym`, `idx_msellers_status`; unique `(gym_id)` where `seller_type = 'GYM_OWNER'` |
| `marketplace_seller_accounts` | `id` (uuid PK), `email` (varchar unique), `phone` (varchar unique), `password_hash` (text), `full_name` (varchar), `status` (`ACTIVE` \| `SUSPENDED` \| `LOCKED`), `last_login_at` | Dedicated auth realm for **Phase 3 External Seller App** | `uidx_msell_acc_email`, `uidx_msell_acc_phone` |
| `marketplace_seller_kyc` | `id` (uuid PK), `seller_id` (uuid FK), `doc_type` (`PAN_CARD` \| `GST_CERT` \| `FSSAI_CERT` \| `CANCELLED_CHEQUE` \| `ID_PROOF`), `object_key` (text, private S3/R2), `mime_type` (varchar), `file_size_bytes` (int), `status` (`PENDING` \| `VERIFIED` \| `REJECTED`), `rejection_note` (text) | `seller_id -> marketplace_sellers.id` (`ON DELETE CASCADE`) | `idx_mseller_kyc_seller` |

### B. Catalog, Variants & Inventory Domain

| Table | Key Columns & Types | Links / Constraints | Indexes & Notes |
| :--- | :--- | :--- | :--- |
| `marketplace_products` | `id` (uuid PK), `seller_id` (uuid FK), `gym_id` (uuid nullable FK), `title` (varchar(255)), `slug` (varchar(280)), `category` (`SUPPLEMENT` \| `APPAREL` \| `GEAR` \| `ACCESSORY` \| `BEVERAGE`), `brand` (varchar), `description` (text), `ingredients` (text), `health_claims_text` (text), `fssai_license_no` (varchar(32) nullable), `is_supplement` (bool), `status` (`DRAFT` \| `PENDING_REVIEW` \| `LIVE` \| `REJECTED` \| `TAKEN_DOWN` \| `OUT_OF_STOCK`), `moderation_flags` (jsonb), `images` (jsonb array of S3/R2 keys), `avg_rating` (numeric(3,2)), `review_count` (int), `search_tsv` (tsvector) | `seller_id -> marketplace_sellers.id`; `gym_id -> gyms.id` (null for P3 outside suppliers) | `idx_mprod_gym_status`, `idx_mprod_seller`, `GIN(search_tsv)` |
| `marketplace_product_variants` | `id` (uuid PK), `product_id` (uuid FK), `sku` (varchar(64)), `flavour` (varchar(64)), `size_label` (varchar(64)), `mrp_paise` (bigint), `selling_price_paise` (bigint), `gst_rate_bps` (int), `hsn_code` (varchar(16)), `stock_qty` (int), `reserved_qty` (int), `batch_number` (varchar(64)), `expiry_date` (date nullable), `is_active` (bool) | `product_id -> marketplace_products.id`; `CHECK (selling_price_paise <= mrp_paise)`, `CHECK (stock_qty >= reserved_qty AND reserved_qty >= 0)` | `idx_mvar_product`, `uidx_mvar_sku_prod` |
| `marketplace_inventory_reservations` | `id` (uuid PK), `variant_id` (uuid FK), `member_id` (uuid FK), `order_id` (uuid FK), `qty` (int), `status` (`HELD` \| `VERIFICATION_HOLD` \| `COMMITTED` \| `RELEASED` \| `EXPIRED`), `expires_at` (timestamptz) | `variant_id -> marketplace_product_variants.id`; `member_id -> gym_members.id` | `idx_minv_res_exp(status, expires_at)` |
| `marketplace_moderation_logs` | `id` (uuid PK), `product_id` (uuid FK), `admin_user_id` (uuid), `action` (`APPROVE` \| `REJECT` \| `TAKE_DOWN`), `prohibited_hits` (jsonb), `notes` (text), `created_at` | `product_id -> marketplace_products.id` | `idx_mmod_prod` |

### C. Cart, Orders, Fulfilment & Post-Order Domain

| Table | Key Columns & Types | Links / Constraints | Indexes & Notes |
| :--- | :--- | :--- | :--- |
| `marketplace_carts` | `id` (uuid PK), `member_id` (uuid FK), `home_gym_id` (uuid FK), `updated_at` | Unique `(member_id)` | `idx_mcart_member` |
| `marketplace_cart_items` | `id` (uuid PK), `cart_id` (uuid FK), `variant_id` (uuid FK), `qty` (int) | `cart_id -> marketplace_carts.id`; unique `(cart_id, variant_id)` | `idx_mci_cart` |
| `marketplace_orders` | `id` (uuid PK), `order_number` (varchar(32) unique), `buyer_member_id` (uuid FK), `buyer_gym_id` (uuid FK), `seller_id` (uuid FK), `seller_gym_id` (uuid nullable FK), `fulfilment_type` (`GYM_PICKUP` \| `SELLER_SELF_DELIVERY` \| `PLATFORM_COURIER`), `payment_mode` (`COMPANY_UPI` \| `COMPANY_BANK` \| `PAY_AT_COUNTER`), `status` (varchar(36)), `subtotal_paise` (bigint), `discount_coins_paise` (bigint), `discount_streak_paise` (bigint), `shipping_paise` (bigint), `gst_paise` (bigint), `tcs_paise` (bigint), `commission_paise` (bigint), `net_seller_paise` (bigint), `total_payable_paise` (bigint), `shipping_address_snapshot` (jsonb), `pickup_otp_hash` (varchar(64)), `pickup_otp_attempts` (int), `delivered_at` (timestamptz), `return_window_ends_at` (timestamptz — **`delivered_at + 7 days`**), `invoice_number` (varchar(40)), `seller_gstin_snapshot` (varchar(15) nullable), `attributed_campaign_id` (uuid nullable) | `buyer_member_id -> gym_members.id`; `buyer_gym_id -> gyms.id`; `seller_id -> marketplace_sellers.id` | `idx_mord_buyer(buyer_member_id, created_at)`, `idx_mord_seller(seller_id, status)`, `idx_mord_hold(status, return_window_ends_at)` |
| `marketplace_order_items` | `id` (uuid PK), `order_id` (uuid FK), `product_id` (uuid), `variant_id` (uuid), `title_snapshot` (varchar), `variant_snapshot` (jsonb), `qty` (int), `unit_price_paise` (bigint), `gst_rate_bps` (int), `gst_paise` (bigint), `line_total_paise` (bigint) | `order_id -> marketplace_orders.id` (`ON DELETE CASCADE`) | `idx_moi_order` |
| `marketplace_shipments` | `id` (uuid PK), `order_id` (uuid FK), `provider` (`GYM_COUNTER` \| `SELLER_OWN` \| `SHIPROCKET` \| `DELHIVERY`), `custom_carrier_name` (varchar nullable), `awb_code` (varchar(64) nullable), `tracking_url` (text nullable), `delivery_proof_key` (text nullable), `status` (varchar(32)), `raw_events` (jsonb), `shipped_at`, `delivered_at` | `order_id -> marketplace_orders.id` | `idx_mship_order`, `idx_mship_awb` |
| `marketplace_returns` | `id` (uuid PK), `order_id` (uuid FK), `buyer_member_id` (uuid FK), `reason_code` (varchar), `description` (text), `evidence_keys` (jsonb), `status` (`REQUESTED` \| `APPROVED` \| `PICKUP_SCHEDULED` \| `RECEIVED` \| `REJECTED` \| `REFUNDED`), `refund_amount_paise` (bigint), `reverse_shipping_borne_by` (`SELLER` \| `BUYER` \| `PLATFORM`) | `order_id -> marketplace_orders.id`; guard: `now() <= return_window_ends_at` | `idx_mret_order` |
| `marketplace_disputes` | `id` (uuid PK), `order_id` (uuid FK), `raised_by` (`BUYER` \| `SELLER`), `category` (varchar), `status` (`OPEN` \| `UNDER_REVIEW` \| `RESOLVED_BUYER` \| `RESOLVED_SELLER` \| `CLOSED`), `assigned_admin_id` (uuid), `resolution_note` (text) | `order_id -> marketplace_orders.id` | `idx_mdisp_status` |
| `marketplace_reviews` | `id` (uuid PK), `product_id` (uuid FK), `order_id` (uuid FK), `buyer_member_id` (uuid FK), `rating` (smallint 1..5), `comment` (text), `is_verified_purchase` (bool) | Unique `(order_id, product_id)` | `idx_mrev_product` |

### D. Company UPI Payments, Ledger, Payouts & Gamification Domain

| Table | Key Columns & Types | Links / Constraints | Indexes & Notes |
| :--- | :--- | :--- | :--- |
| `marketplace_payments` | `id` (uuid PK), `order_id` (uuid FK), `payment_mode` (`COMPANY_UPI` \| `COMPANY_BANK` \| `PAY_AT_COUNTER`), `company_account_id` (uuid), `upi_intent_uri` (text), `buyer_utr` (varchar(64) nullable), `buyer_vpa` (varchar(255) nullable), `proof_object_key` (text nullable), `idempotency_key` (varchar(128)), `amount_paise` (bigint), `status` (`AWAITING_PAYMENT` \| `SUBMITTED_FOR_REVIEW` \| `APPROVED` \| `REJECTED` \| `REFUND_PENDING` \| `REFUNDED` \| `FAILED`), `verified_by_admin_id` (uuid nullable), `verified_at` (timestamptz nullable), `rejection_reason` (text nullable), `refund_utr` (varchar(64) nullable) | `order_id -> marketplace_orders.id` | `idx_mpay_order`, `uidx_mpay_utr` (where approved/submitted), `idx_mpay_review_queue(status, created_at)` |
| `marketplace_ledger_entries` | `id` (uuid PK), `order_id` (uuid FK), `seller_id` (uuid FK), `entry_type` (`GROSS_SALE` \| `COMMISSION_10PCT` \| `TCS_HOLD` \| `REFUND_DEBIT` \| `PAYOUT_RELEASE` \| `AD_SPEND`), `direction` (`CREDIT` \| `DEBIT`), `amount_paise` (bigint), `balance_after_paise` (bigint), `created_at` | Immutable append-only | `idx_mled_seller_time` |
| `marketplace_payouts` | `id` (uuid PK), `seller_id` (uuid FK), `order_ids` (jsonb array), `gross_paise` (bigint), `commission_paise` (bigint), `tcs_paise` (bigint), `net_amount_paise` (bigint), `destination_mode` (`UPI` \| `BANK_TRANSFER`), `destination_masked` (varchar), `settlement_utr` (varchar(64) nullable), `status` (`ON_HOLD` \| `ELIGIBLE` \| `PROCESSING` \| `SETTLED` \| `FAILED` \| `REVERSED`), `eligible_at` (timestamptz), `settled_by_admin_id` (uuid nullable), `settled_at` (timestamptz nullable) | `seller_id -> marketplace_sellers.id` | `idx_mpayout_eligible(status, eligible_at)` |
| `marketplace_seller_ad_wallets` | `seller_id` (uuid PK FK), `balance_paise` (bigint), `updated_at` | Prepaid ad balance for `FLAT_SLOT` and `CPC` campaigns | `CHECK (balance_paise >= 0)` |
| `marketplace_loyalty_rules` | `id` (uuid PK), `xp_per_100_inr` (int), `coins_per_100_inr` (int), `max_coin_redeem_bps` (int default `1000`), `streak_tiers` (jsonb e.g. `[{days:7, discountBps:300}, {days:30, discountBps:700}]`), `is_active` (bool) | Central Web configurable rules | `idx_mloyal_active` |
| `marketplace_coin_ledger` | `id` (uuid PK), `member_id` (uuid FK), `gym_id` (uuid FK), `delta` (int), `balance_after` (int), `source` (`ORDER_EARN` \| `ORDER_REDEEM` \| `ORDER_REFUND_CLAWBACK` \| `ADMIN_ADJ`), `reference_id` (uuid) | `member_id -> gym_members.id` | `idx_mcoin_mem` |
| `marketplace_xp_ledger` | `id` (uuid PK), `member_id` (uuid FK), `gym_id` (uuid FK), `delta_xp` (int), `source` (`SHOP_ORDER` \| `WORKOUT` \| `STREAK`), `reference_id` (uuid) | `member_id -> gym_members.id` | `idx_mxp_mem` |

---

## 3. Central DB Extensions (`backend/shared/central-database/schema/`)

| Table / Extension | Key Columns | Purpose |
| :--- | :--- | :--- |
| `central_company_bank_accounts` *(new)* | `id`, `label`, `upi_vpa`, `beneficiary_name`, `bank_name`, `account_number_enc`, `ifsc_code`, `qr_payload`, `is_primary`, `is_active` | Stores Company UPI/Bank receiving details shown to buyers at checkout & verified by Admin Desk |
| `central_ad_templates` *(seed)* | `template_key = 'MARKETPLACE_PRODUCT_CARD'`, `layout_type = 'CARD'` | Enables `PRODUCT` sponsored cards in existing `AdvertisementStudioPage.tsx` |
| `marketplace_sponsored_campaigns` *(new)* | `id`, `campaign_id -> central_ad_campaigns.id`, `seller_id`, `product_id`, `billing_model` (`FLAT_SLOT` \| `CPC`), `slot_plan` (`DAILY` \| `WEEKLY` nullable), `slot_fee_paise` (bigint), `cpc_rate_paise` (bigint), `daily_budget_paise` (bigint), `spent_paise` (bigint), `target_cities` (jsonb), `target_gym_ids` (jsonb), `impressions` (bigint), `clicks` (bigint), `attributed_orders` (int) | Extends `central_ad_campaigns` with dual-billing pricing (`FLAT_SLOT` and `CPC` at different configurable rates) & seller attribution |
| `marketplace_ad_rate_cards` *(new)* | `id`, `placement_key`, `billing_model` (`FLAT_SLOT` \| `CPC`), `duration_unit` (`DAY` \| `WEEK` \| `CLICK`), `price_paise` (bigint), `is_active` | Central Web price configuration so Flat Daily/Weekly vs CPC rates are distinct and governed |
| `marketplace_feature_flags` *(new)* | `id`, `flag_key`, `scope` (`GLOBAL` \| `GYM`), `gym_id` (nullable), `enabled` | Controls P1/P2/P3 rollout |
| `marketplace_commission_rules` *(new)* | `id`, `category`, `seller_type`, `commission_bps` (default `1000` = 10%), `tcs_bps` (default `100` = 1%), `hold_days` (default `7`) | Central fee & hold window governance |

---

## 4. Tenancy & Data Isolation Rules

1. **P1–P2 Tenant Isolation:** All member shop queries filter by `buyer_gym_id = req.member.gymId` (`seller.gym_id = member.gym_id`).
2. **P3 External Seller & Cross-Gym Isolation:** External sellers authenticate via `marketplace_seller_accounts` and can **never** query `gym_members`, `attendance`, or `users`.
3. **Order-Level PII Only:** Sellers (Gym Owner & External Supplier) receive `{buyerName, buyerPhone, shippingAddressSnapshot}` only via `GET /orders/:id` while status is in `PAID`..`RETURN_WINDOW`. No bulk member export endpoint exists for sellers.
