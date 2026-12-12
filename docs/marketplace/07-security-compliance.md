# 07 — Security, RBAC & India Compliance Checklist

---

## 1. RBAC Permission Matrix & Tenant Scoping

| Role | Tenant / Scope | Allowed Permissions | Strictly Denied |
| :--- | :--- | :--- | :--- |
| **Member (`MEMBER`)** | `buyer_member_id`, `buyer_gym_id` (own gym in P1/P2; all approved in P3 browse) | Browse/search `LIVE` catalog, manage own cart, place orders, submit Company UPI UTR, view own Pickup OTP & GST invoice, file 7d return, post verified review | Access seller KYC, modify catalog, access other members' orders or ad wallets |
| **Gym Owner Seller (`GYM_OWNER`)** | `seller_id` linked to `req.user.gymId` | Apply for seller KYC, upload KYC, manage own gym's products/variants/stock, view/fulfil own orders (incl. P1 counter pay & Pickup OTP), view payouts, run product ads for own SKUs | Browse or export `gym_members` contact lists from marketplace endpoints; view buyer data of non-order members; approve own KYC/products/payments |
| **External Supplier (`EXTERNAL_SUPPLIER` — P3)** | `seller_id` in `marketplace_seller_accounts` | Same seller catalog, order-level fulfilment (`SELLER_OWN` / `PLATFORM_COURIER`), payouts & sponsored ads | **Zero** access to `/v1/owner/*`, `gyms` operational tables, `gym_members`, `attendance`, or `users` |
| **Platform Admin / Support (`SUPPORT_ADMIN`)** | Global (Central Web w/ MFA) | Review seller KYC, moderate products, verify Company UPI UTRs, inspect orders & resolve returns/disputes, trigger Buyer refunds | Change `10%` commission rules, override KYC encryption keys, settle unverified payouts if dual-control enforced |
| **Super Admin / Developer (`SUPER_ADMIN`)** | Global (Central Web w/ MFA) | All Support permissions + batch payout settlement, feature flags, commission & loyalty config, ad rate cards, audit export | Modifying immutable `audit_logs` or `marketplace_ledger_entries` |

---

## 2. Threat Model & Controls

| Threat | Vector / Impact | Control |
| :--- | :--- | :--- |
| **Fake / Replayed UTR Proof** | Buyer submits fabricated screenshot or reuses an old UTR to steal goods | Unique DB index `uidx_mpay_utr` prevents UTR reuse; payment stays `PAYMENT_UNDER_REVIEW` until Central Admin verifies **exact amount + UTR** in Company Bank statement before notifying Seller (`PAID`). |
| **Concurrent Inventory Oversell** | Two buyers purchase last unit simultaneously | Checkout acquires PostgreSQL row lock (`SELECT ... FOR UPDATE`) on `marketplace_product_variants` inside a transaction and creates a time-bound `HELD` (`15m`) -> `VERIFICATION_HOLD` (`24h`) reservation. |
| **Unauthorized Member Contact Scraping** | External or owner seller harvests member phones/emails for off-platform spam | No member list API exists in seller routes; `GET /orders/:id` returns buyer `{name, phone, address}` **only** while order is active (`PAID`..`RETURN_WINDOW`), masked 30d post-settlement, with every access logged in `audit_logs`. |
| **KYC / Bank Account Data Breach** | DB dump exposes PAN, Aadhaar/ID docs, or Seller Bank Account numbers | PAN & Bank account numbers encrypted at rest via `AES-256-GCM` (`pan_enc`, `bank_account_enc`); raw files stored in private S3/R2 buckets served only via short-lived (`5 min`) pre-signed URLs scoped to owner/admin role. |
| **Prohibited / Dangerous Supplements** | Seller lists steroids, SARMs, or false medical cure claims | Automated keyword + health-claims pre-screen before `PENDING_REVIEW`; mandatory human Admin moderation (`marketplace_moderation_logs`) before any product reaches `LIVE`. |
| **Pickup OTP Brute Force** | Attacker guesses 6-digit OTP at gym counter | `pickup_otp_hash` stored as `SHA-256`; max `5` attempts per order before OTP locks and requires Seller/Admin reset + member notification. |
| **Sponsored Ad CPC Click Fraud** | Competitor bot drains seller's CPC wallet | Deduplicate chargeable clicks by `(campaign_id, member_id, 1-hour bucket)`, enforce daily campaign caps, and verify authenticated Member JWT + valid `deliveryId`. |
| **Malicious File Uploads (KYC / Product)** | Executable / SVG XSS uploaded as document or image | Strict MIME/magic-byte allowlist (`image/jpeg`, `image/png`, `image/webp`, `application/pdf` for KYC), `<= 5 MB` cap, forced download headers (`Content-Disposition: attachment`). |

---

## 3. India Regulatory & Compliance Checklist

> **CRITICAL:** **EVERY item below is marked `NEEDS LEGAL REVIEW` and MUST be signed off by qualified Indian legal & tax counsel before P2/P3 commercial launch.**

| Area | Applicability to GymDeck Marketplace | Required Product Control | Status |
| :--- | :--- | :--- | :---: |
| **FSSAI Act & Nutraceutical Regulations 2022** | Health supplements, protein powders, pre-workouts, beverages | Mandatory `fssai_number` & `fssai_expiry` for supplement sellers + `ingredients` + `batch_number` + `expiry_date` per variant + daily expiry suspension cron. | **NEEDS LEGAL REVIEW** |
| **Consumer Protection (E-Commerce) Rules, 2020** | Marketplace E-Commerce Entity obligations | Display seller legal name, address, country of origin, helpline, return policy (`7 days`), grievance officer contact on PDP & checkout; no pre-ticked boxes; "Sponsored" label on paid ads. | **NEEDS LEGAL REVIEW** |
| **Legal Metrology (Packaged Commodities) Rules, 2011** | All pre-packaged fitness gear & supplements | Mandatory MRP display (`selling_price_paise <= mrp_paise`), net quantity/weight, manufacturer/importer details & shelf life/expiry on PDP. | **NEEDS LEGAL REVIEW** |
| **GST, E-Commerce Operator (ECO) Rules & GSTIN Optionality** | Sellers with optional `gstin` + P3 cross-state shipping + platform `10%` commission invoice | Platform issues tax invoice on its `10%` commission & ad fees; seller invoices buyer using `seller_gstin_snapshot` if provided, or unregistered bill-of-supply format. **Verify threshold/inter-state exemptions.** | **NEEDS LEGAL REVIEW** |
| **CGST Act Sec 52 (TCS @ 0.5% / 1%) & Income Tax Sec 194-O (TDS)** | Marketplace collecting buyer funds via Company UPI and settling net funds to sellers | Ledger includes `tcs_paise` deduction field & payout breakdown; legal/CA review needed on current applicable Sec 52 / Sec 194-O thresholds & remittance filings. | **NEEDS LEGAL REVIEW** |
| **RBI Payment Aggregator / Escrow Guidelines (Company UPI Custody)** | Platform temporarily collects buyer UPI money into Company Bank for `7 days` and settles to third-party sellers | High regulatory importance: collecting funds for third-party sellers on Company Bank vs nodal/escrow account **must** be cleared with banking & RBI counsel to avoid unlicensed PA classification. | **NEEDS LEGAL REVIEW** |
| **DPDP Act 2023 (Consent & Purpose Limitation)** | Promotional shop notifications, sponsored ads & order PII | Reuse `central_member_consents` (`gym_operational`, `gymdeck_promotional`, `member_app_notifications`); promotional shop pushes/emails require opt-in; strict order-PII masking after fulfilment. | **NEEDS LEGAL REVIEW** |
