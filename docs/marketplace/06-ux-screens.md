# 06 — UX Screen Inventory, Navigation & Notifications

> **Scope:** Screen inventory, purpose, key states, and navigation flows (no pixel design). Every flow traces Screen -> API (`04-api-spec.md`) -> Table (`02-data-model.md`) -> State (`03-state-machines.md`).

---

## 1. Cross-App Navigation Overview

```mermaid
flowchart TB
    subgraph MemberApp["Member Mobile App"]
        MShop["Shop Tab (Local-First + Sponsored)"] --> MPDP["Product Detail (Variants, FSSAI, Reviews)"]
        MPDP --> MCart["Cart & Loyalty Preview (XP/Coins/Streak)"]
        MCart --> MCheckout["Company UPI Checkout + UTR Submit"]
        MCheckout --> MOrders["My Orders (OTP, Track, Invoice, 7d Return)"]
    end

    subgraph OwnerApp["Owner Mobile App"]
        OManage["Gym Inventory / Shop Hub"] --> OSeller["Become a Seller / KYC + UPI/Bank"]
        OManage --> OProd["Products & Variants (Moderate Status)"]
        OManage --> OOrders["Seller Orders (Accept, Pack, OTP, Self/Courier)"]
        OManage --> OPayouts["Earnings & Payouts (7d Hold + UTR)"]
    end

    subgraph ExtSellerApp["External Seller App (P3)"]
        ESOnboard["Standalone KYC & Bank/UPI"] --> ESProd["Catalog & Batch/Expiry"]
        ESProd --> ESOrd["Self-Delivery / Platform Courier Orders"]
        ESOrd --> ESAds["Sponsored Product Ads (Flat Slot / CPC)"]
    end

    subgraph CentralWeb["Central Web Console"]
        CWSel["Seller KYC Queue"]
        CWMod["Product Moderation Queue"]
        CWPay["Company UPI Payment Verify Desk"]
        CWSettle["7d Hold & Payout Settlement Desk"]
        CWDisp["Returns & Disputes Desk"]
        CWAds["Ad Studio (PRODUCT Card + Rate Cards)"]
        CWCfg["Commission, Loyalty & Feature Flags"]
        CWAna["Marketplace Funnel & GMV Analytics"]
    end
```

---

## 2. Screen Inventory

### A. Member Mobile (`apps/member-mobile`)

| Screen | Purpose & Navigation Path | Key States | Trace (API -> Table) |
| :--- | :--- | :--- | :--- |
| **Shop Home** *(New Tab)* | Browse gym store + local-first catalog (`Home Gym -> City -> All in P3`), search, category filters, streak discount banner, Sponsored cards | `Loading`, `Home Gym Only (P1/P2)`, `Cross-Gym (P3)`, `Empty Gym Shop`, `Sponsored Labelled` | `GET /v1/member/shop/catalog` -> `marketplace_products` + `central_ad_campaigns` |
| **Product Detail (PDP)** | Select flavour/size variant, view MRP vs selling price, ingredients, FSSAI no, batch/expiry, `Gym-Verified Seller` badge, reviews | `In Stock`, `Low Stock`, `Out of Stock`, `Pickup Only (P1)` | `GET /v1/member/shop/catalog/:id` -> `marketplace_product_variants` |
| **Cart & Loyalty Summary** | Edit qty, toggle coin redemption (`max 10%`), preview automatic workout-streak discount & XP/coins to earn | `Empty`, `Stock Conflict Adjusted`, `Coins + Streak Applied` | `POST /v1/member/shop/checkout/preview` -> `marketplace_carts` |
| **Checkout & Company UPI Pay** | Select delivery mode (`Gym Pickup`, `Seller Delivery`, `Courier` / `P1 Pay at Counter`), view Company UPI QR/VPA & Intent button, submit UTR + screenshot | `Awaiting Payment`, `15m Hold Countdown`, `UTR Submitted (Under Review)`, `Payment Rejected (Re-submit)` | `POST /orders` -> `POST /orders/:id/submit-utr` -> `marketplace_payments` |
| **Order Detail & Tracking** | View order status stepper, **6-digit Pickup OTP** (when `READY_FOR_PICKUP`), Courier/Self-delivery tracking link, GST Invoice PDF, **Request Return** (`<= 7d`), **Write Review** | `PAYMENT_UNDER_REVIEW`, `PAID`, `READY_FOR_PICKUP`, `SHIPPED`, `RETURN_WINDOW`, `SETTLED`, `REFUNDED` | `GET /orders/:id`, `POST /orders/:id/returns` -> `marketplace_orders` |

### B. Owner Mobile (`apps/owner-mobile`) & External Seller App (`apps/seller-mobile` P3)

| Screen | Purpose | Key States | Trace (API -> Table) |
| :--- | :--- | :--- | :--- |
| **Seller Onboarding & KYC** | Business details, PAN, optional GSTIN, FSSAI (if supplements), **Seller Payout UPI VPA & Bank Account**, encrypted KYC upload | `NOT_APPLIED`, `KYC_PENDING`, `UNDER_REVIEW`, `APPROVED`, `REJECTED (w/ reason)`, `SUSPENDED` | `POST /seller/apply`, `POST /seller/kyc/submit` -> `marketplace_sellers` |
| **Product & Variant Studio** | Create/edit product, variants, MRP/selling price, stock, batch/expiry, FSSAI/ingredients, submit to moderation | `DRAFT`, `PENDING_REVIEW`, `LIVE`, `REJECTED (fix highlights)`, `TAKEN_DOWN`, `OUT_OF_STOCK` | `POST /products`, `POST /products/:id/submit` -> `marketplace_products` |
| **Seller Order Desk** | Confirm P1 Counter cash, Accept & Pack paid orders, Dispatch via **Seller Self-Delivery** or **Platform Courier (Shiprocket/Delhivery)**, verify **Member Pickup OTP** | `Waiting P1 Counter Cash`, `Action Required (PAID)`, `Ready Pickup`, `Shipped`, `Returned` | `GET /orders`, `/confirm-counter-pay`, `/verify-pickup-otp`, `/dispatch` -> `marketplace_orders` |
| **Seller Payouts & Ledger** | Track gross sales, `10%` platform commission, `7-day` return hold timer, settled bank/UPI transfers with settlement UTR | `ON_HOLD (days left)`, `ELIGIBLE`, `SETTLED (UTR)`, `FAILED` | `GET /payouts` -> `marketplace_payouts` |
| **Sponsored Ads (P3)** | View Flat Daily/Weekly vs CPC rate cards, fund prepaid ad wallet, launch `PRODUCT` ad targeting cities/gyms | `Draft`, `Pending Review`, `Published`, `Paused`, `Wallet Low` | `GET /ads/rate-cards`, `POST /ads/campaigns` -> `marketplace_sponsored_campaigns` |

### C. Central Web Console (`apps/central-web`)

| Console Page | Purpose & Key Operator Workflow |
| :--- | :--- |
| **Seller Review Queue** | Inspect PAN, optional GSTIN, FSSAI certs, Bank/UPI VPA; Approve / Reject (with reason) / Suspend. |
| **Product Moderation Queue** | Auto-flagged prohibited-keyword & health-claim alerts side-by-side with FSSAI/batch metadata; Approve / Reject / Takedown. |
| **Company UPI Payment Desk** | Match Buyer `buyer_utr` + payment screenshot + exact paise against Company Bank feed; Approve (notifies Seller!) or Reject (notifies Buyer). |
| **Order, Return & Dispute Desk** | Intervene in `RTO`, `DAMAGED` claims, 7-day return disputes; trigger Buyer UPI Refund & record refund UTR. |
| **Payout & Commission Desk** | Release eligible post-7d batches (`90%` net after `10%` commission), export bank NEFT/UPI CSV, record Seller `settlement_utr`. |
| **Advertisement Studio (Extend)** | Manage `MARKETPLACE_PRODUCT_CARD` creatives, Flat Daily/Weekly & CPC rate cards, approve seller campaigns, inspect impression/click/order ROI. |
| **Rules & Feature Flags** | Configure commission (`10%`), return hold (`7d`), XP/coin earn/cap & streak discount tiers, and per-phase/per-gym feature flags. |
| **Marketplace Analytics** | Funnel (`Applied -> Approved -> First LIVE Product -> First Sale`), GMV, Commission Revenue, UPI Verification SLA, Ad Revenue (`FLAT_SLOT` vs `CPC`). |

---

## 3. Notification Events & Channels Matrix

| Event | Trigger | Member | Seller (Owner/P3) | Central Admin | Channels |
| :--- | :--- | :---: | :---: | :---: | :--- |
| `SELLER_KYC_SUBMITTED` | `UNDER_REVIEW` | — | Confirm | Review Alert | In-App, Email |
| `SELLER_APPROVED` / `REJECTED` | Admin decision | — | Alert + reason | — | Push, In-App, Email |
| `PRODUCT_APPROVED` / `REJECTED` | Moderation outcome | — | Alert + fix note | — | Push, In-App, Email |
| `UTR_SUBMITTED` | `PAYMENT_UNDER_REVIEW` | Receipt confirm | — | Queue Alert | In-App (Member), Web Alert (Admin) |
| `PAYMENT_APPROVED` | Admin verifies Company UPI credit (`PAID`) | Order Confirmed | **New Paid Order Action!** | — | **Push, In-App, Email** (Seller + Member) |
| `PAYMENT_REJECTED` | Unmatched UTR | Re-submit UTR | — | — | Push, In-App, Email |
| `ORDER_READY_PICKUP` | `READY_FOR_PICKUP` | **Pickup OTP Alert** | — | — | Push, In-App (+ Email backup) |
| `ORDER_SHIPPED` | `SHIPPED` (Self/Courier) | Tracking link | — | — | Push, In-App |
| `RETURN_REQUESTED` | Within 7d window | Claim logged | Alert + Freeze hold | Dispute queue | Push, In-App, Email |
| `PAYOUT_SETTLED` | Admin records `settlement_utr` | — | Payout Credited + UTR | — | Push, In-App, Email |
| `LOW_STOCK_OR_EXPIRY` | Stock `<= 5` or expiry `<= 30d` | — | Inventory Warning | Auto-flag if expired | In-App, Email |
| `AD_WALLET_LOW` | CPC balance `< ₹100` | — | Top-up prompt | — | Push, In-App, Email |
