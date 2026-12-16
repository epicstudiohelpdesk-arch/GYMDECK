/**
 * GymDeck Seller Marketplace ("Shop") — Shared Types, Validators & Pure Domain Helpers
 */

export const SELLER_STATUSES = [
  'APPLIED',
  'KYC_PENDING',
  'UNDER_REVIEW',
  'APPROVED',
  'REJECTED',
  'SUSPENDED',
] as const;
export type SellerStatus = (typeof SELLER_STATUSES)[number];

export const PRODUCT_STATUSES = [
  'DRAFT',
  'PENDING_REVIEW',
  'LIVE',
  'REJECTED',
  'TAKEN_DOWN',
  'OUT_OF_STOCK',
] as const;
export type ProductStatus = (typeof PRODUCT_STATUSES)[number];

export const PRODUCT_CATEGORIES = [
  'SUPPLEMENTS',
  'APPAREL',
  'EQUIPMENT',
  'ACCESSORIES',
  'BEVERAGES',
] as const;
export type ProductCategory = (typeof PRODUCT_CATEGORIES)[number];

export const FULFILMENT_MODES = [
  'GYM_PICKUP',
  'SELLER_SELF_DELIVERY',
  'PLATFORM_COURIER',
] as const;
export type FulfilmentMode = (typeof FULFILMENT_MODES)[number];

export const PAYMENT_METHODS = [
  'PAY_AT_COUNTER',
  'COMPANY_UPI',
  'COMPANY_BANK_TRANSFER',
  'YOUPI_UPI',
  'COD',
] as const;
export type MarketplacePaymentMethod = (typeof PAYMENT_METHODS)[number];

export const ORDER_STATUSES = [
  'PLACED',
  'PAYMENT_UNDER_REVIEW',
  'PAID',
  'SELLER_ACCEPTED',
  'PACKED',
  'READY_FOR_PICKUP',
  'SHIPPED',
  'DELIVERED',
  'RETURN_WINDOW',
  'RETURN_REQUESTED',
  'SETTLED',
  'CANCELLED',
  'REFUNDED',
] as const;
export type MarketplaceOrderStatus = (typeof ORDER_STATUSES)[number];

export const PAN_RE = /^[A-Z]{5}[0-9]{4}[A-Z]$/;
export const GSTIN_RE = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
export const FSSAI_RE = /^[0-9]{14}$/;
export const IFSC_RE = /^[A-Z]{4}0[A-Z0-9]{6}$/;
export const UPI_VPA_RE = /^[a-zA-Z0-9._-]{2,64}@[a-zA-Z0-9.-]{2,64}$/;
export const UTR_RE = /^[A-Za-z0-9_-]{6,40}$/;

const PROHIBITED_KEYWORDS = [
  'sarm',
  'ostarine',
  'ligandrol',
  'rad140',
  'yk11',
  'dmaa',
  'dmha',
  'ephedra',
  'dnp',
  'anabolic steroid',
  'trenbolone',
  'dianabol',
  'clenbuterol',
  'sibutramine',
  'hgh injection',
];

const MISLEADING_CLAIMS = [
  'cures cancer',
  'cure cancer',
  'treats diabetes',
  'cure diabetes',
  'guaranteed weight loss in 7 days',
  'melts fat overnight',
  'replaces chemotherapy',
];

export interface ComplianceScanResult {
  passed: boolean;
  hardBlocked: boolean;
  flags: string[];
  reasons: string[];
}

/**
 * Scan product title/description/ingredients/FSSAI for prohibited substances and health claims.
 */
export function scanProductCompliance(input: {
  title: string;
  description: string;
  category: string;
  ingredients?: string | null;
  fssaiLicense?: string | null;
  variants?: Array<{ batchNumber?: string | null; expiryDate?: string | null }>;
}): ComplianceScanResult {
  const flags: string[] = [];
  const reasons: string[] = [];
  let hardBlocked = false;

  const haystack = `${input.title} ${input.description} ${input.ingredients || ''}`.toLowerCase();

  for (const kw of PROHIBITED_KEYWORDS) {
    if (haystack.includes(kw)) {
      flags.push(`PROHIBITED_SUBSTANCE:${kw.toUpperCase()}`);
      reasons.push(`Contains prohibited keyword "${kw}".`);
      hardBlocked = true;
    }
  }

  for (const claim of MISLEADING_CLAIMS) {
    if (haystack.includes(claim)) {
      flags.push(`HEALTH_CLAIM_REVIEW:${claim.toUpperCase()}`);
      reasons.push(`Unverified medical claim detected ("${claim}").`);
    }
  }

  if (input.category === 'SUPPLEMENTS' || input.category === 'BEVERAGES') {
    if (!input.fssaiLicense || !FSSAI_RE.test(input.fssaiLicense.trim())) {
      flags.push('MISSING_FSSAI_LICENSE');
      reasons.push('Valid 14-digit FSSAI license number is required for supplements and beverages.');
    }
    if (!input.ingredients || input.ingredients.trim().length < 5) {
      flags.push('MISSING_INGREDIENTS');
      reasons.push('Ingredient list is required for supplements and beverages.');
    }
    const variants = input.variants || [];
    const missingBatchOrExpiry = variants.some((v) => !v.batchNumber || !v.expiryDate);
    if (variants.length > 0 && missingBatchOrExpiry) {
      flags.push('MISSING_BATCH_OR_EXPIRY');
      reasons.push('Each supplement/beverage variant requires batch number and expiry date.');
    }
  }

  return {
    passed: reasons.length === 0,
    hardBlocked,
    flags,
    reasons,
  };
}

/**
 * Compute marketplace commission and net seller payable in integer minor units (paise).
 * Default commission is 1000 bps (10%).
 */
export function calculateCommissionBreakdown(params: {
  orderTotalMinor: number;
  shippingMinor?: number;
  commissionBps?: number;
  enforceTcs?: boolean;
  tcsBps?: number;
}): {
  commissionableMinor: number;
  commissionMinor: number;
  tdsTcsMinor: number;
  netSellerPayableMinor: number;
} {
  const commissionBps = params.commissionBps ?? 1000;
  const shippingMinor = Math.max(0, params.shippingMinor ?? 0);
  const commissionableMinor = Math.max(0, params.orderTotalMinor - shippingMinor);
  const commissionMinor = Math.round((commissionableMinor * commissionBps) / 10_000);
  const tdsTcsMinor =
    params.enforceTcs && (params.tcsBps ?? 100) > 0
      ? Math.round((commissionableMinor * (params.tcsBps ?? 100)) / 10_000)
      : 0;
  const netSellerPayableMinor = Math.max(
    0,
    params.orderTotalMinor - commissionMinor - tdsTcsMinor
  );
  return {
    commissionableMinor,
    commissionMinor,
    tdsTcsMinor,
    netSellerPayableMinor,
  };
}

/**
 * Calculate loyalty coin & streak discounts capped so final total never drops below ₹1 (100 minor) on paid checkout.
 */
export function calculateCheckoutDiscounts(params: {
  subtotalMinor: number;
  streakDays: number;
  availableCoins: number;
  requestedCoins: number;
  maxCoinRedeemBps: number;
  streakTiers: Array<{ minStreakDays: number; discountBps: number }>;
  xpPer100Inr: number;
  coinsPer100Inr: number;
}): {
  streakDiscountMinor: number;
  coinsRedeemed: number;
  coinDiscountMinor: number;
  xpEarned: number;
  coinsEarned: number;
} {
  const sortedTiers = [...params.streakTiers].sort((a, b) => b.minStreakDays - a.minStreakDays);
  const matchedTier = sortedTiers.find((t) => params.streakDays >= t.minStreakDays);
  const streakDiscountMinor = matchedTier
    ? Math.round((params.subtotalMinor * matchedTier.discountBps) / 10_000)
    : 0;

  const afterStreakMinor = Math.max(0, params.subtotalMinor - streakDiscountMinor);
  const maxCoinDiscountByRule = Math.floor((afterStreakMinor * params.maxCoinRedeemBps) / 10_000);
  // 1 coin = 100 minor (₹1)
  const maxCoinsByRule = Math.floor(maxCoinDiscountByRule / 100);
  const coinsRedeemed = Math.max(
    0,
    Math.min(params.requestedCoins, params.availableCoins, maxCoinsByRule)
  );
  const coinDiscountMinor = coinsRedeemed * 100;

  const netMerchandiseMinor = Math.max(0, afterStreakMinor - coinDiscountMinor);
  const unitsOf100Inr = Math.floor(netMerchandiseMinor / 10_000);
  const xpEarned = Math.max(0, unitsOf100Inr * params.xpPer100Inr);
  const coinsEarned = Math.max(0, unitsOf100Inr * params.coinsPer100Inr);

  return {
    streakDiscountMinor,
    coinsRedeemed,
    coinDiscountMinor,
    xpEarned,
    coinsEarned,
  };
}

/**
 * Mask a UPI VPA safely for UI display (e.g., "rah***@okicici").
 */
export function maskUpiVpa(vpa: string): string {
  const trimmed = vpa.trim();
  const atIdx = trimmed.indexOf('@');
  if (atIdx <= 2) return trimmed;
  return `${trimmed.slice(0, 2)}***${trimmed.slice(atIdx)}`;
}

/**
 * Generate a URL-safe slug + short random suffix.
 */
export function slugifyTitle(title: string): string {
  const base = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 60);
  const suffix = Math.random().toString(36).slice(2, 7);
  return `${base || 'product'}-${suffix}`;
}

/**
 * Generate standard NPCI UPI intent link for Company UPI QR checkout.
 */
export function buildCompanyUpiIntent(params: {
  upiVpa: string;
  beneficiaryName: string;
  amountMinor: number;
  transactionNote: string;
  orderRef: string;
}): string {
  const amountRupees = (params.amountMinor / 100).toFixed(2);
  const query = new URLSearchParams({
    pa: params.upiVpa,
    pn: params.beneficiaryName,
    am: amountRupees,
    cu: 'INR',
    tn: params.transactionNote.slice(0, 50),
    tr: params.orderRef.slice(0, 35),
  });
  return `upi://pay?${query.toString()}`;
}

export function generateOrderNumber(): string {
  const d = new Date();
  const ymd = `${d.getUTCFullYear()}${String(d.getUTCMonth() + 1).padStart(2, '0')}${String(
    d.getUTCDate()
  ).padStart(2, '0')}`;
  const rand = Math.random().toString(36).substring(2, 8).toUpperCase();
  return `GD-${ymd}-${rand}`;
}

/**
 * Shared shipping fee calculator used by both checkout preview and order placement.
 * Charges per distinct seller suborder for delivery modes.
 */
export function calculateShippingMinor(
  sellerCount: number,
  fulfilmentMode?: FulfilmentMode | null
): number {
  const count = Math.max(1, sellerCount);
  if (fulfilmentMode === 'PLATFORM_COURIER') return 4900 * count;
  if (fulfilmentMode === 'SELLER_SELF_DELIVERY') return 2900 * count;
  return 0;
}
