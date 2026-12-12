# 03 — State Machines (Transitions, Guards & Triggers)

---

## 1. Seller Lifecycle

```mermaid
stateDiagram-v2
    [*] --> APPLIED: Submit business info + payout UPI/Bank
    APPLIED --> KYC_PENDING: Upload session created
    KYC_PENDING --> UNDER_REVIEW: PAN + Payout UPI/Bank + mandatory KYC docs submitted
    UNDER_REVIEW --> APPROVED: Central Admin approves KYC & bank/UPI format
    UNDER_REVIEW --> REJECTED: Admin rejects with reason
    REJECTED --> KYC_PENDING: Seller fixes docs & re-submits
    APPROVED --> SUSPENDED: Admin suspends (fraud, complaints, FSSAI expiry)
    SUSPENDED --> APPROVED: Admin reinstates after review
```

| Transition | Guard | Side Effects |
| :--- | :--- | :--- |
| `KYC_PENDING -> UNDER_REVIEW` | `pan_enc` present AND (`payout_upi_vpa` OR `bank_account_enc` present) AND mandatory docs uploaded; **Note:** `gstin` is **optional** | Create Central Admin review queue item; write `audit_logs` |
| `UNDER_REVIEW -> APPROVED` | Admin has `marketplace.sellers.review` | Set `is_gym_verified = true` if `GYM_OWNER`; dispatch push/email/in-app notification |
| `APPROVED -> SUSPENDED` | Admin action or daily FSSAI expiry job | Hide all seller `LIVE` products immediately; pause pending `ELIGIBLE` payouts until cleared |

---

## 2. Product Lifecycle

```mermaid
stateDiagram-v2
    [*] --> DRAFT: Seller creates product + variants + batch/expiry
    DRAFT --> PENDING_REVIEW: Submit for moderation
    PENDING_REVIEW --> LIVE: Auto-screen pass + Admin approves
    PENDING_REVIEW --> REJECTED: Prohibited item / illegal health claim / missing FSSAI
    REJECTED --> DRAFT: Seller edits & resubmits
    LIVE --> OUT_OF_STOCK: Sum of (stock_qty - reserved_qty) across active variants == 0
    OUT_OF_STOCK --> LIVE: Seller restocks variant > 0
    LIVE --> TAKEN_DOWN: Admin takedown or seller archive
    TAKEN_DOWN --> PENDING_REVIEW: Seller appeals / edits for re-review
```

| Guard / Automated Pre-Screen | Rule |
| :--- | :--- |
| **Prohibited Items Check** | Blocklist regex/dictionary (anabolic steroids, SARMs, prescription/Schedule H drugs, DNP, unapproved stimulants) auto-flags `moderation_flags.prohibitedHits`; blocks auto-publish and routes for `REJECT`. |
| **Health Claims Check** | Detects therapeutic/cure claims ("cures diabetes", "treats PCOS", "treats cancer") -> flags mandatory review & requires claim removal. |
| **Supplement FSSAI Guard** | If `is_supplement = true` (`SUPPLEMENT` \| `BEVERAGE`), `fssai_license_no`, `ingredients`, and `expiry_date` are mandatory before `PENDING_REVIEW`. |
| **Pricing Invariant** | `selling_price_paise <= mrp_paise` enforced per variant. |

---

## 3. Order Lifecycle (Company UPI Verification + P1 Counter Flow)

```mermaid
stateDiagram-v2
    [*] --> PLACED: Checkout reserves stock (15m HELD TTL)
    PLACED --> PAYMENT_UNDER_REVIEW: P2/P3 Buyer pays Company UPI & submits UTR/proof (24h VERIFICATION_HOLD)
    PLACED --> PAID: P1 PAY_AT_COUNTER confirmed paid by Gym Owner
    PLACED --> CANCELLED: 15m TTL expired or buyer cancels
    PAYMENT_UNDER_REVIEW --> PAID: Central Admin verifies Company Bank/UPI credit & approves
    PAYMENT_UNDER_REVIEW --> CANCELLED: Admin rejects invalid/unmatched UTR (release stock + notify buyer)
    PAID --> SELLER_ACCEPTED: Seller notified -> accepts order
    PAID --> CANCELLED: Seller rejects -> triggers manual/UPI refund
    SELLER_ACCEPTED --> PACKED: Seller packs items & uploads batch check
    PACKED --> READY_FOR_PICKUP: GYM_PICKUP (6-digit Pickup OTP minted)
    PACKED --> SHIPPED: SELLER_SELF_DELIVERY or PLATFORM_COURIER (AWB / POD info)
    READY_FOR_PICKUP --> DELIVERED: Member Pickup OTP verified at gym counter
    SHIPPED --> DELIVERED: Courier webhook delivered OR Seller self-delivery confirmed
    DELIVERED --> RETURN_WINDOW: Starts 7-day hold window (delivered_at + 7d)
    RETURN_WINDOW --> SETTLED: 7d passes with no open return/dispute -> payout ELIGIBLE
    DELIVERED --> REFUNDED: Return received / Dispute resolved for buyer
    RETURN_WINDOW --> REFUNDED: Return received / Dispute resolved for buyer
```

| Critical Transition | Guard | Side Effects |
| :--- | :--- | :--- |
| `PLACED -> PAYMENT_UNDER_REVIEW` | Non-empty `buyer_utr` (unique per submitted/approved payment) + `COMPANY_UPI`/`COMPANY_BANK` | Upgrade stock reservation `HELD -> VERIFICATION_HOLD` (`expires_at = now + 24h`); enqueue Admin Payment Verification Queue |
| `PAYMENT_UNDER_REVIEW -> PAID` | Admin (`marketplace.payments.verify`) confirms UTR credited in Company Bank | Reservation -> `COMMITTED`; decrement `stock_qty`; create `ON_HOLD` payout record (`eligible_at` after 7d post-delivery); credit XP/coins via `domainEvents`; mint hashed `pickup_otp_hash` if `GYM_PICKUP`; **Notify Seller & Buyer** |
| `READY_FOR_PICKUP -> DELIVERED` | `sha256(otp) == pickup_otp_hash` & `attempts < 5` | Set `delivered_at = now`, `return_window_ends_at = now + 7 days`, state `RETURN_WINDOW` |
| `RETURN_WINDOW -> SETTLED` | `now >= return_window_ends_at` AND no `OPEN` return/dispute | Transition payout `ON_HOLD -> ELIGIBLE` (net `90%` after `10%` commission & TCS); create immutable ledger entry |

---

## 4. Payment Lifecycle (Company UPI / Bank & Counter)

| State | Meaning | Trigger |
| :--- | :--- | :--- |
| `AWAITING_PAYMENT` | Order created; Company UPI QR/VPA or P1 Counter displayed | `POST /v1/member/shop/orders` |
| `SUBMITTED_FOR_REVIEW` | Buyer paid Company UPI/Bank & submitted UTR/screenshot | `POST /v1/member/shop/orders/:id/submit-utr` |
| `APPROVED` | Admin verified credit in Company Bank statement *(or Owner marked Cash paid in P1)* | `POST /v1/central/marketplace/payments/:id/approve` |
| `REJECTED` | Admin could not match UTR / amount mismatch -> notifies Buyer to re-submit or cancel | `POST /v1/central/marketplace/payments/:id/reject` |
| `REFUND_PENDING` | Admin initiated refund to Buyer's UPI/Bank after cancellation/return | Return `RECEIVED` or post-`PAID` cancel |
| `REFUNDED` | Admin records Buyer refund UTR -> closes refund | `POST /v1/central/marketplace/refunds/:id/complete` |

---

## 5. Shipment Lifecycle

| State | Mode | Meaning / Trigger |
| :--- | :--- | :--- |
| `PENDING` | All | Order `PACKED`, awaiting dispatch / counter handover |
| `READY_AT_COUNTER` | `GYM_PICKUP` | Stored at gym counter; waiting for member OTP |
| `AWB_GENERATED` | `PLATFORM_COURIER` | Platform created AWB on Shiprocket / Delhivery |
| `SELF_DISPATCHED` | `SELLER_OWN` | Seller dispatched via own courier/runner; enters custom tracking / ETA / courier name |
| `IN_TRANSIT` | `PLATFORM_COURIER` \| `SELLER_OWN` | Webhook `IN_TRANSIT` or Seller status update |
| `OUT_FOR_DELIVERY` | `PLATFORM_COURIER` \| `SELLER_OWN` | Webhook `OUT_FOR_DELIVERY` or Seller update |
| `DELIVERED` | All | Courier webhook `DELIVERED`, Seller POD/OTP confirm, or Gym Pickup OTP verify -> starts **7-day return window** |
| `RTO_INITIATED` | `PLATFORM_COURIER` \| `SELLER_OWN` | Undeliverable -> Admin opens refund/reship workflow |

---

## 6. Payout Lifecycle (Manual / Batch Transfer to Seller UPI or Bank)

| State | Meaning | Trigger / Guard |
| :--- | :--- | :--- |
| `ON_HOLD` | Company holds buyer's UPI funds during delivery + **7-day** return window | Order `PAID` (`COMPANY_UPI` / `COMPANY_BANK`) |
| `ELIGIBLE` | 7 days post-delivery elapsed with zero open returns/disputes; net = `90%` of gross (minus TCS/return deductions) | Hold-release hourly worker (`RETURN_WINDOW -> SETTLED`) |
| `PROCESSING` | Admin exports/initiates bank NEFT/IMPS or UPI batch to seller's `payout_upi_vpa` / `bank_account_enc` | Admin clicks "Initiate Settlement Batch" in Central Web |
| `SETTLED` | Admin records `settlement_utr` confirming transfer sent to seller | `POST /v1/central/marketplace/payouts/:id/settle` |
| `FAILED` | Bank/UPI transfer bounced (wrong VPA/IFSC) -> alerts Seller to update details | Admin marks `FAILED` with reason |
| `REVERSED` | Clawback/offset in `marketplace_ledger_entries` due to post-settlement dispute | Admin dispute resolution |
