# 05 — Sequence Diagrams

---

## 1. Seller Onboarding (Gym Owner & P3 External Seller)

```mermaid
sequenceDiagram
    actor Seller as Gym Owner / P3 Seller
    participant App as Owner App / P3 Seller App
    participant API as Backend Gateway
    participant S3 as Private S3 / R2
    participant Admin as Central Web Admin

    Seller->>App: Tap "Become a Seller" + enter PAN, optional GSTIN, FSSAI, Payout UPI/Bank
    App->>API: POST /v1/{owner|seller}/shop/seller/apply
    API-->>App: 201 { sellerId, status: APPLIED }
    App->>API: POST /seller/kyc/upload-url (PAN, FSSAI, Cheque/Bank)
    API-->>App: Pre-signed PUT URLs
    App->>S3: Upload encrypted/private docs
    App->>API: POST /seller/kyc/submit
    API-->>App: Status = UNDER_REVIEW
    Admin->>API: GET /v1/central/marketplace/sellers/queue
    Admin->>API: POST /sellers/:id/approve (verifies docs + UPI/Bank)
    API->>API: Create audit_log + domain_event (SELLER_APPROVED)
    API-->>Seller: Push + Email + In-App: "Seller Account Approved"
```

---

## 2. Product Listing & Moderation

```mermaid
sequenceDiagram
    actor Seller as Approved Seller
    participant App as Seller App
    participant API as Catalog & Moderation Service
    participant Admin as Central Web Moderator

    Seller->>App: Add product + variants (flavour/size, MRP, price, stock, batch, expiry, FSSAI, ingredients)
    App->>API: POST /v1/{owner|seller}/shop/products (DRAFT)
    Seller->>App: Tap "Submit for Review"
    App->>API: POST /products/:id/submit
    API->>API: Run prohibited-items + health-claims + supplement FSSAI guard
    alt Fails hard blocklist / missing mandatory FSSAI
        API-->>App: 422 Moderation Pre-Screen Failed (fixes required)
    else Passes pre-screen
        API-->>App: Status = PENDING_REVIEW (with optional health-claim warning flags)
        Admin->>API: POST /v1/central/marketplace/moderation/:id/approve
        API-->>Seller: Push + In-App: "Product is LIVE"
    end
```

---

## 3. Checkout with Company UPI, Admin Payment Verification & Seller Notification

```mermaid
sequenceDiagram
    actor Buyer as Member App
    participant API as Order & Payment Service
    participant DB as PostgreSQL
    participant Bank as Company UPI / Bank
    actor Admin as Central Admin Desk
    actor Seller as Owner / Seller App

    Buyer->>API: POST /v1/member/shop/orders (Idempotency-Key)
    API->>DB: TX: SELECT variant FOR UPDATE -> insert HELD reservation (15m) + PLACED order
    API-->>Buyer: Return Company UPI QR + Intent URI + orderId
    Buyer->>Bank: Pays exact total_payable_paise via GPay / PhonePe / Paytm
    Buyer->>API: POST /orders/:id/submit-utr { buyerUtr, proofObjectKey? }
    API->>DB: Check unique UTR -> extend hold to VERIFICATION_HOLD (24h) -> status = PAYMENT_UNDER_REVIEW
    API-->>Admin: Queue alert: Verify UTR & amount in Company Bank statement
    Admin->>Bank: Confirm credit for buyerUtr
    Admin->>API: POST /v1/central/marketplace/payments/:id/approve
    API->>DB: TX: payment=APPROVED, order=PAID, reservation=COMMITTED, decrement stock_qty, mint GST invoice + pickup OTP + ON_HOLD payout
    API->>Seller: Push + Email + In-App: "New Paid Order — Accept & Pack"
    API-->>Buyer: Push + In-App: "Payment Verified — Order Confirmed"
```

*(In Phase 1 `PAY_AT_COUNTER`, Member pays directly at gym counter and Owner calls `POST /v1/owner/shop/orders/:id/confirm-counter-pay` to mark `PAID` without Admin verification.)*

---

## 4. Fulfilment — Gym Counter Pickup (OTP Handover) vs Self / Courier

```mermaid
sequenceDiagram
    actor Seller as Owner / Seller
    actor Member as Member Buyer
    participant API as Fulfilment Service
    participant Courier as Shiprocket / Delhivery

    Seller->>API: POST /orders/:id/accept -> POST /orders/:id/pack
    alt Fulfilment == GYM_PICKUP
        API-->>Member: Push + In-App: "Ready at Gym Counter — Pickup OTP: 482910"
        Member->>Seller: Presents OTP at gym counter
        Seller->>API: POST /orders/:id/verify-pickup-otp { otp: "482910" }
        API->>API: sha256(otp) match -> status = RETURN_WINDOW (ends_at = +7 days)
    else Fulfilment == PLATFORM_COURIER
        Seller->>API: POST /orders/:id/dispatch { provider: SHIPROCKET | DELHIVERY }
        API->>Courier: Create shipment + generate AWB -> status = SHIPPED
        Courier-->>API: POST /v1/webhooks/courier/{provider} (DELIVERED)
        API->>API: status = RETURN_WINDOW (ends_at = +7 days)
    else Fulfilment == SELLER_SELF_DELIVERY
        Seller->>API: POST /orders/:id/dispatch { provider: SELLER_OWN, trackingUrl }
        Seller->>API: POST /orders/:id/mark-self-delivered { proofObjectKey }
        API->>API: status = RETURN_WINDOW (ends_at = +7 days)
    end
```

---

## 5. Return & Buyer UPI Refund (Within 7 Days)

```mermaid
sequenceDiagram
    actor Buyer as Member Buyer
    participant API as Returns & Dispute Service
    actor Admin as Central Admin Desk
    actor Seller as Seller App

    Buyer->>API: POST /v1/member/shop/orders/:id/returns (reason, photos)
    API->>API: Verify now <= return_window_ends_at (7 days) -> freeze payout ON_HOLD
    API-->>Seller: Notify return request -> Seller / Admin approves
    Admin->>API: POST /v1/central/marketplace/returns/:id/resolve (RECEIVED -> refund buyer)
    Admin->>Buyer: Transfer refund via UPI/Bank -> POST /refunds/:id/complete { refundUtr }
    API->>API: Order -> REFUNDED; reverse earned coins; debit Seller ledger if post-settlement
```

---

## 6. 7-Day Hold Release & Settlement Payout to Seller UPI / Bank

```mermaid
sequenceDiagram
    participant Cron as Hold Release Worker
    participant DB as Ledger & Payout Service
    actor Admin as Central Web Finance
    participant Bank as Company Bank / UPI
    actor Seller as Seller App

    Cron->>DB: Hourly scan: orders in RETURN_WINDOW where now >= delivered_at + 7d AND no open return/dispute
    DB->>DB: Order -> SETTLED; compute Net = Gross - 10% Commission - (TCS if applicable); Payout -> ELIGIBLE
    Admin->>DB: Open Eligible Payouts Batch -> view Seller UPI VPA / Bank Account
    Admin->>Bank: Send net_amount_paise via UPI / IMPS / NEFT
    Admin->>DB: POST /v1/central/marketplace/payouts/:id/settle { settlementUtr }
    DB->>DB: Record immutable PAYOUT_RELEASE ledger entry; Payout -> SETTLED
    DB-->>Seller: Push + Email + In-App: "Payout Settled (UTR ...)"
```

---

## 7. Sponsored Product Ad (`FLAT_SLOT` / `CPC`) -> Order Attribution

```mermaid
sequenceDiagram
    actor Seller as P3 Seller
    participant CW as Central Web Ad Studio
    participant MemberApp as Member Shop Feed
    participant API as Ads & Analytics Service

    Seller->>CW: Fund Ad Wallet -> Submit PRODUCT Ad (FLAT_SLOT Daily/Weekly OR CPC rate, city/gym target)
    CW->>API: Admin approves -> status = PUBLISHED in central_ad_campaigns
    MemberApp->>API: GET /v1/member/shop/catalog
    API-->>MemberApp: Interleave "Sponsored" product card + deliveryId + campaignId
    MemberApp->>API: POST /v1/member/shop/ads/events (IMPRESSION -> CLICK)
    alt billing_model == CPC
        API->>API: Deduplicate per (member, campaign, hour) -> atomic debit cpc_rate_paise from ad wallet
    end
    Note over MemberApp,API: Member completes checkout within 24h window -> order.attributed_campaign_id recorded
```
