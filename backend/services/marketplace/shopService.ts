/**
 * GymDeck Marketplace — Member Storefront, Cart & Checkout Preview Service
 */

import { and, desc, eq, ilike, inArray, isNull, or, sql, SQL } from 'drizzle-orm';
import { db } from '../../shared/database';
import {
  gymMembers,
  marketplaceCartItems,
  marketplaceCarts,
  marketplaceCoinLedger,
  marketplaceLoyaltyRules,
  marketplaceProductVariants,
  marketplaceProducts,
  marketplaceReviews,
  marketplaceSellers,
  marketplaceXpLedger,
} from '../../shared/database/schema';
import { AppError } from '../../shared/errors';
import {
  getActiveSponsoredProductSlots,
  getEffectiveFeatureFlags,
  getPrimaryCompanyUpiAccount,
} from './governanceClient';
import {
  buildCompanyUpiIntent,
  calculateCheckoutDiscounts,
  calculateShippingMinor,
  PRODUCT_CATEGORIES,
  ProductCategory,
} from './types';
import {
  productDetailCache,
  searchSuggestionsCache,
  storefrontCatalogCache,
} from './cacheAndEvents';
import { dashboardService } from '../member/dashboardService';
import { config } from '../../shared/config';

export type StorefrontSort = 'RELEVANCE' | 'PRICE_ASC' | 'PRICE_DESC' | 'RATING' | 'DISCOUNT';

export interface StorefrontFilter {
  q?: string;
  category?: string;
  scope?: 'OWN_GYM' | 'ALL';
  sort?: StorefrontSort;
  page?: number;
  limit?: number;
}

const CATEGORY_SYNONYMS: Record<ProductCategory, string[]> = {
  SUPPLEMENTS: ['protein', 'whey', 'creatine', 'supplement', 'supplements', 'nutrition', 'preworkout', 'bcaa', 'amino', 'isolate'],
  BEVERAGES: ['drink', 'drinks', 'beverage', 'beverages', 'hydration', 'shake', 'shakes', 'electrolyte', 'water', 'energy'],
  ACCESSORIES: ['gear', 'accessory', 'accessories', 'shaker', 'bottle', 'belt', 'straps', 'gloves', 'bag', 'towel'],
  APPAREL: ['apparel', 'clothing', 'shirt', 'tshirt', 't-shirt', 'tee', 'tees', 'shorts', 'hoodie', 'jogger', 'wear'],
  EQUIPMENT: ['equipment', 'dumbbell', 'barbell', 'kettlebell', 'mat', 'band', 'bands', 'weights', 'gear'],
};

const CATEGORY_DISPLAY_LABELS: Record<ProductCategory, string> = {
  SUPPLEMENTS: 'Protein & Supplements',
  BEVERAGES: 'Hydration & Drinks',
  ACCESSORIES: 'Gym Gear & Accessories',
  APPAREL: 'Gym Apparel',
  EQUIPMENT: 'Training Equipment',
};

function escapeLikePattern(value: string): string {
  return value.replace(/[\\%_]/g, '\\$&');
}

function normalizeCompact(value: string): string {
  return value.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function editDistance(a: string, b: string): number {
  if (a === b) return 0;
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;

  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  let curr = new Array<number>(n + 1);
  for (let i = 1; i <= m; i += 1) {
    curr[0] = i;
    for (let j = 1; j <= n; j += 1) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      curr[j] = Math.min(curr[j - 1]! + 1, prev[j]! + 1, prev[j - 1]! + cost);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        curr[j] = Math.min(curr[j]!, (prev[j - 2] ?? m + n) + 1);
      }
    }
    const tmp = prev;
    prev = curr;
    curr = tmp;
  }
  return prev[n]!;
}

function bigramDice(a: string, b: string): number {
  if (a.length < 2 || b.length < 2) return 0;
  const mapA = new Map<string, number>();
  for (let i = 0; i < a.length - 1; i += 1) {
    const bg = a.slice(i, i + 2);
    mapA.set(bg, (mapA.get(bg) || 0) + 1);
  }
  let hits = 0;
  for (let i = 0; i < b.length - 1; i += 1) {
    const bg = b.slice(i, i + 2);
    const count = mapA.get(bg) || 0;
    if (count > 0) {
      hits += 1;
      mapA.set(bg, count - 1);
    }
  }
  return (2 * hits) / (a.length - 1 + (b.length - 1));
}

function consonantSkeleton(word: string): string {
  if (!word) return '';
  const first = word[0]!;
  const rest = word.slice(1).replace(/[aeiouy]/g, '');
  return (first + rest).replace(/(.)\1+/g, '$1');
}

function tokenSimilarity(token: string, candidateWord: string): number {
  const t = normalizeCompact(token);
  const w = normalizeCompact(candidateWord);
  if (!t || !w) return 0;
  if (w === t) return 1;
  if (w.startsWith(t)) return 0.92;
  if (w.includes(t) && t.length >= 2) return 0.82;
  if (t.length < 3 || w.length < 3) return 0;

  const maxLen = Math.max(t.length, w.length);
  const dist = editDistance(t, w);
  const maxAllowedDist = t.length <= 5 ? 1 : 2;
  const editSim = dist <= maxAllowedDist ? 1 - dist / maxLen : 0;
  const diceSim = bigramDice(t, w);

  let skeletonSim = 0;
  if (t.length >= 4 && w.length >= 4 && t[0] === w[0] && dist <= Math.ceil(maxLen * 0.45)) {
    const skT = consonantSkeleton(t);
    const skW = consonantSkeleton(w);
    if (skT.length >= 3 && skT === skW) {
      skeletonSim = 0.74;
    } else if (skT.length >= 3 && skW.length >= 3 && editDistance(skT, skW) <= 1 && dist <= 3) {
      skeletonSim = 0.64;
    }
  }

  const best = Math.max(editSim, diceSim, skeletonSim);
  return best >= 0.56 ? best : 0;
}

function expandSynonymCategories(token: string): ProductCategory[] {
  const clean = token.trim().toLowerCase();
  if (!clean) return [];
  const matches: ProductCategory[] = [];
  for (const [cat, words] of Object.entries(CATEGORY_SYNONYMS) as Array<[ProductCategory, string[]]>) {
    if (
      cat.toLowerCase().includes(clean) ||
      words.some((w) => w.startsWith(clean) || (clean.length >= 3 && w.includes(clean)))
    ) {
      matches.push(cat);
    }
  }
  return matches;
}

function computeDiscountPct(priceMinor: number, mrpMinor: number): number {
  if (mrpMinor <= priceMinor || mrpMinor <= 0) return 0;
  return Math.round(((mrpMinor - priceMinor) / mrpMinor) * 100);
}

function buildStorefrontConditions(
  gymId: string,
  allowCrossGym: boolean,
  category?: string,
  search?: string
): Array<SQL | undefined> {
  const conditions: Array<SQL | undefined> = [
    eq(marketplaceSellers.status, 'APPROVED'),
    inArray(marketplaceProducts.status, ['LIVE', 'OUT_OF_STOCK']),
  ];

  if (!allowCrossGym) {
    conditions.push(
      or(
        eq(marketplaceSellers.gymId, gymId),
        eq(marketplaceProducts.gymId, gymId),
        and(eq(marketplaceSellers.sellerType, 'PLATFORM_OFFICIAL'), isNull(marketplaceProducts.gymId))
      )
    );
  }
  if (category) {
    conditions.push(eq(marketplaceProducts.category, category));
  }
  if (search) {
    const tokens = search
      .trim()
      .toLowerCase()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 4);
    for (const token of tokens) {
      const pattern = `%${escapeLikePattern(token)}%`;
      const compact = normalizeCompact(token);
      const compactPattern = compact.length >= 2 ? `%${escapeLikePattern(compact)}%` : null;
      const matchedCats = expandSynonymCategories(token);
      conditions.push(
        or(
          ilike(marketplaceProducts.title, pattern),
          ilike(marketplaceProducts.brand, pattern),
          ilike(marketplaceProducts.category, pattern),
          ilike(marketplaceSellers.displayName, pattern),
          ilike(marketplaceProducts.description, pattern),
          ilike(marketplaceProducts.ingredients, pattern),
          ...(compactPattern
            ? [
                sql`LOWER(REGEXP_REPLACE(${marketplaceProducts.title}, '[^a-zA-Z0-9]', '', 'g')) LIKE ${compactPattern}`,
                sql`LOWER(REGEXP_REPLACE(${marketplaceProducts.brand}, '[^a-zA-Z0-9]', '', 'g')) LIKE ${compactPattern}`,
              ]
            : []),
          ...(matchedCats.length > 0 ? [inArray(marketplaceProducts.category, matchedCats)] : []),
          compactPattern
            ? sql`EXISTS (SELECT 1 FROM marketplace_product_variants v WHERE v.product_id = ${marketplaceProducts.id} AND v.is_active = true AND (v.flavour ILIKE ${pattern} OR v.size_label ILIKE ${pattern} OR v.sku ILIKE ${pattern} OR LOWER(REGEXP_REPLACE(COALESCE(v.size_label, '') || COALESCE(v.flavour, '') || COALESCE(v.sku, ''), '[^a-zA-Z0-9]', '', 'g')) LIKE ${compactPattern}))`
            : sql`EXISTS (SELECT 1 FROM marketplace_product_variants v WHERE v.product_id = ${marketplaceProducts.id} AND v.is_active = true AND (v.flavour ILIKE ${pattern} OR v.size_label ILIKE ${pattern} OR v.sku ILIKE ${pattern}))`
        )
      );
    }
  }
  return conditions;
}

function scoreProductSearchRelevance(
  product: {
    title: string;
    brand: string;
    category: string;
    sellerName?: string | null;
    ingredients?: string | null;
    description?: string | null;
    variants?: Array<{ flavour?: string | null; sizeLabel?: string | null; sku?: string | null }>;
  },
  rawSearch: string
): number {
  const q = rawSearch.trim().toLowerCase();
  if (!q) return 0;
  const compactQ = normalizeCompact(q);
  const title = product.title.toLowerCase();
  const brand = product.brand.toLowerCase();
  const category = product.category.toLowerCase();
  const seller = (product.sellerName || '').toLowerCase();
  const ingredients = (product.ingredients || '').toLowerCase();
  const desc = (product.description || '').toLowerCase();
  const variantText = (product.variants || [])
    .map((v) => `${v.flavour || ''} ${v.sizeLabel || ''} ${v.sku || ''}`.toLowerCase())
    .join(' ');
  const compactHaystack = normalizeCompact(`${title} ${brand} ${variantText}`);

  let score = 0;
  if (title === q) score += 150;
  else if (title.startsWith(q)) score += 110;
  else if (title.includes(q)) score += 70;
  if (brand === q) score += 80;
  else if (brand.startsWith(q)) score += 55;
  else if (brand.includes(q)) score += 38;
  if (category.includes(q)) score += 26;
  if (seller.includes(q)) score += 18;
  if (compactQ.length >= 2 && compactHaystack.includes(compactQ)) score += 22;

  for (const token of q.split(/\s+/).filter(Boolean)) {
    const cTok = normalizeCompact(token);
    if (title.includes(token) || (cTok.length >= 2 && normalizeCompact(title).includes(cTok))) score += 24;
    if (brand.includes(token) || (cTok.length >= 2 && normalizeCompact(brand).includes(cTok))) score += 16;
    if (category.includes(token) || expandSynonymCategories(token).includes(product.category as ProductCategory)) {
      score += 12;
    }
    if (variantText.includes(token) || (cTok.length >= 2 && normalizeCompact(variantText).includes(cTok))) {
      score += 14;
    }
    if (seller.includes(token)) score += 8;
    if (ingredients.includes(token)) score += 6;
    if (desc.includes(token)) score += 4;
  }
  return score;
}

function scoreProductFuzzyRelevance(
  product: {
    title: string;
    brand: string;
    category: string;
    sellerName?: string | null;
    variants?: Array<{ flavour?: string | null; sizeLabel?: string | null; sku?: string | null }>;
  },
  rawSearch: string
): number {
  const tokens = rawSearch
    .trim()
    .toLowerCase()
    .split(/\s+/)
    .filter((t) => normalizeCompact(t).length >= 2)
    .slice(0, 4);
  if (tokens.length === 0) return 0;

  const titleWords = product.title.split(/[^a-zA-Z0-9]+/).filter(Boolean);
  const brandWords = product.brand.split(/[^a-zA-Z0-9]+/).filter(Boolean);
  const sellerWords = (product.sellerName || '').split(/[^a-zA-Z0-9]+/).filter(Boolean);
  const variantWords = (product.variants || []).flatMap((v) =>
    `${v.flavour || ''} ${v.sizeLabel || ''} ${v.sku || ''}`.split(/[^a-zA-Z0-9]+/).filter(Boolean)
  );
  const catWords = [
    product.category,
    ...(CATEGORY_SYNONYMS[product.category as ProductCategory] || []),
  ];

  let totalScore = 0;
  let matchedTokens = 0;

  for (const tok of tokens) {
    let bestTokenSim = 0;
    let weight = 1;

    for (const w of titleWords) {
      const s = tokenSimilarity(tok, w);
      if (s > bestTokenSim) {
        bestTokenSim = s;
        weight = 1.25;
      }
    }
    for (const w of brandWords) {
      const s = tokenSimilarity(tok, w);
      if (s * 1.1 > bestTokenSim * weight) {
        bestTokenSim = s;
        weight = 1.1;
      }
    }
    for (const w of variantWords) {
      const s = tokenSimilarity(tok, w);
      if (s > bestTokenSim * weight) {
        bestTokenSim = s;
        weight = 1.0;
      }
    }
    for (const w of catWords) {
      const s = tokenSimilarity(tok, w);
      if (s * 0.85 > bestTokenSim * weight) {
        bestTokenSim = s;
        weight = 0.85;
      }
    }
    for (const w of sellerWords) {
      const s = tokenSimilarity(tok, w);
      if (s * 0.75 > bestTokenSim * weight) {
        bestTokenSim = s;
        weight = 0.75;
      }
    }

    if (bestTokenSim >= 0.56) {
      matchedTokens += 1;
      totalScore += bestTokenSim * weight * 50;
    }
  }

  const requiredHits = tokens.length <= 2 ? tokens.length : Math.ceil(tokens.length * 0.65);
  return matchedTokens >= requiredHits ? Math.round(totalScore) : 0;
}

function selectBestMatchingVariant<
  T extends {
    id: string;
    sku?: string | null;
    flavour?: string | null;
    sizeLabel?: string | null;
    priceMinor: number;
    mrpMinor: number;
    stockQty: number;
    reservedQty: number;
  },
>(variants: T[], rawSearch: string): { variant: T; variantMatchedQuery: boolean } {
  const q = rawSearch.trim().toLowerCase();
  const tokens = q ? q.split(/\s+/).filter(Boolean) : [];
  if (tokens.length === 0) {
    const inStockLowest = [...variants]
      .filter((v) => v.stockQty - v.reservedQty > 0)
      .sort((a, b) => a.priceMinor - b.priceMinor)[0];
    return {
      variant: inStockLowest || variants[0]!,
      variantMatchedQuery: false,
    };
  }

  let best = variants[0]!;
  let bestScore = -1;
  let anyVariantHit = false;

  for (const v of variants) {
    const avail = Math.max(0, v.stockQty - v.reservedQty);
    const vText = `${v.flavour || ''} ${v.sizeLabel || ''} ${v.sku || ''}`.toLowerCase();
    const vWords = vText.split(/[^a-zA-Z0-9]+/).filter(Boolean);
    let matchScore = 0;

    for (const tok of tokens) {
      const cTok = normalizeCompact(tok);
      if (vText.includes(tok) || (cTok.length >= 2 && normalizeCompact(vText).includes(cTok))) {
        matchScore += 30;
      } else {
        for (const vw of vWords) {
          const sim = tokenSimilarity(tok, vw);
          if (sim >= 0.6) {
            matchScore += Math.round(sim * 20);
            break;
          }
        }
      }
    }

    if (matchScore > 0) anyVariantHit = true;
    const totalScore = matchScore + (avail > 0 ? 5 : 0);
    if (totalScore > bestScore || (totalScore === bestScore && v.priceMinor < best.priceMinor)) {
      bestScore = totalScore;
      best = v;
    }
  }

  if (!anyVariantHit) {
    const inStockLowest = [...variants]
      .filter((v) => v.stockQty - v.reservedQty > 0)
      .sort((a, b) => a.priceMinor - b.priceMinor)[0];
    return { variant: inStockLowest || variants[0]!, variantMatchedQuery: false };
  }

  return { variant: best, variantMatchedQuery: true };
}

async function loadActiveVariantsByProduct(productIds: string[]) {
  const variants = productIds.length
    ? await db
        .select()
        .from(marketplaceProductVariants)
        .where(
          and(
            inArray(marketplaceProductVariants.productId, productIds),
            eq(marketplaceProductVariants.isActive, true)
          )
        )
    : [];

  const variantsByProduct = new Map<string, typeof variants>();
  for (const v of variants) {
    const list = variantsByProduct.get(v.productId) || [];
    list.push(v);
    variantsByProduct.set(v.productId, list);
  }
  return variantsByProduct;
}

export class MarketplaceShopService {
  async getMemberCoinAndXpBalance(gymId: string, memberId: string) {
    const [coinRow] = await db
      .select({ total: sql<number>`COALESCE(SUM(${marketplaceCoinLedger.coinsDelta}), 0)::int` })
      .from(marketplaceCoinLedger)
      .where(
        and(eq(marketplaceCoinLedger.gymId, gymId), eq(marketplaceCoinLedger.memberId, memberId))
      );

    const [xpRow] = await db
      .select({ total: sql<number>`COALESCE(SUM(${marketplaceXpLedger.xpDelta}), 0)::int` })
      .from(marketplaceXpLedger)
      .where(
        and(eq(marketplaceXpLedger.gymId, gymId), eq(marketplaceXpLedger.memberId, memberId))
      );

    return {
      coinBalance: Math.max(0, Number(coinRow?.total ?? 0)),
      xpTotal: Math.max(0, Number(xpRow?.total ?? 0)),
    };
  }

  async getEffectiveLoyaltyRule(gymId: string) {
    const rows = await db
      .select()
      .from(marketplaceLoyaltyRules)
      .where(eq(marketplaceLoyaltyRules.isActive, true))
      .orderBy(desc(marketplaceLoyaltyRules.updatedAt));

    const gymSpecific = rows.find((r) => r.gymId === gymId);
    const globalRule = rows.find((r) => r.gymId === null);
    return (
      gymSpecific ||
      globalRule || {
        xpPer100Inr: 10,
        coinsPer100Inr: 5,
        maxCoinRedeemBps: 2000,
        streakDiscountTiersJson: [
          { minStreakDays: 7, discountBps: 500 },
          { minStreakDays: 30, discountBps: 1000 },
        ],
      }
    );
  }

  /**
   * Local-first product catalog:
   * - Phase 1/2 shows only own gym's approved seller LIVE products unless phaseP3Enabled is active.
   * - Ranks own-gym in-stock products first, followed by external/cross-gym products in P3.
   * - Interleaves active SPONSORED slots with mandatory `isSponsored: true` disclosure.
   */
  async listStorefrontProducts(gymId: string, memberId: string, filter: StorefrontFilter = {}) {
    const [flags, loyalty] = await Promise.all([
      getEffectiveFeatureFlags(gymId),
      this.getMemberCoinAndXpBalance(gymId, memberId),
    ]);

    if (!flags.phaseP1Enabled) {
      return {
        flags,
        items: [],
        total: 0,
        sponsoredSlots: [],
        loyalty,
        page: filter.page || 1,
        limit: filter.limit || 20,
      };
    }

    const page = Math.max(1, filter.page || 1);
    const limit = Math.min(50, Math.max(1, filter.limit || 20));
    const search = (filter.q || '').trim().toLowerCase();
    const sortMode: StorefrontSort = filter.sort || 'RELEVANCE';
    const allowCrossGym = flags.phaseP3Enabled && filter.scope !== 'OWN_GYM';
    const flagsSig = `${Number(flags.phaseP1Enabled)}${Number(flags.phaseP2Enabled)}${Number(flags.phaseP3Enabled)}${Number(flags.allowSponsoredAds)}${Number(flags.allowPlatformCourier)}`;
    const cacheKey = `${gymId}|${flagsSig}|${allowCrossGym ? 'ALL' : 'OWN'}|${filter.category || ''}|${sortMode}|${search}|${page}|${limit}`;

    const cached = storefrontCatalogCache.get(cacheKey);
    if (cached) {
      return {
        ...cached,
        loyalty,
      };
    }

    const conditions = buildStorefrontConditions(
      gymId,
      allowCrossGym,
      filter.category,
      search || undefined
    );

    const [initialProductRows, sponsoredRaw] = await Promise.all([
      db
        .select({
          product: marketplaceProducts,
          sellerName: marketplaceSellers.displayName,
          sellerType: marketplaceSellers.sellerType,
          verifiedBadge: marketplaceSellers.verifiedBadge,
          sellerGymId: marketplaceSellers.gymId,
        })
        .from(marketplaceProducts)
        .innerJoin(marketplaceSellers, eq(marketplaceProducts.sellerId, marketplaceSellers.id))
        .where(and(...conditions))
        .orderBy(desc(marketplaceProducts.createdAt)),
      getActiveSponsoredProductSlots({ gymId, limit: 3 }),
    ]);

    let productRows = initialProductRows;
    let usedFuzzyFallback = false;

    if (search && productRows.length === 0) {
      const poolConditions = buildStorefrontConditions(gymId, allowCrossGym, filter.category);
      const poolRows = await db
        .select({
          product: marketplaceProducts,
          sellerName: marketplaceSellers.displayName,
          sellerType: marketplaceSellers.sellerType,
          verifiedBadge: marketplaceSellers.verifiedBadge,
          sellerGymId: marketplaceSellers.gymId,
        })
        .from(marketplaceProducts)
        .innerJoin(marketplaceSellers, eq(marketplaceProducts.sellerId, marketplaceSellers.id))
        .where(and(...poolConditions))
        .orderBy(desc(marketplaceProducts.avgRatingMilli), desc(marketplaceProducts.createdAt))
        .limit(100);

      const poolVariants = await loadActiveVariantsByProduct(poolRows.map((r) => r.product.id));
      const fuzzyMatched = poolRows
        .map((r) => ({
          row: r,
          fuzzyScore: scoreProductFuzzyRelevance(
            {
              title: r.product.title,
              brand: r.product.brand,
              category: r.product.category,
              sellerName: r.sellerName,
              variants: poolVariants.get(r.product.id) || [],
            },
            search
          ),
        }))
        .filter((entry) => entry.fuzzyScore > 0)
        .sort((a, b) => b.fuzzyScore - a.fuzzyScore);

      if (fuzzyMatched.length > 0) {
        productRows = fuzzyMatched.map((entry) => entry.row);
        usedFuzzyFallback = true;
      }
    }

    const variantsByProduct = await loadActiveVariantsByProduct(
      productRows.map((r) => r.product.id)
    );

    const mapped = productRows
      .map((r) => {
        const prodVariants = (variantsByProduct.get(r.product.id) || []).map((v) => ({
          id: v.id,
          sku: v.sku,
          flavour: v.flavour,
          sizeLabel: v.sizeLabel,
          mrpMinor: v.mrpMinor,
          priceMinor: v.priceMinor,
          gstRateBps: v.gstRateBps,
          availableQty: Math.max(0, v.stockQty - v.reservedQty),
          batchNumber: v.batchNumber,
          expiryDate: v.expiryDate,
        }));
        const totalAvail = prodVariants.reduce((sum, v) => sum + v.availableQty, 0);
        const minPriceMinor = prodVariants.length
          ? Math.min(...prodVariants.map((v) => v.priceMinor))
          : 0;
        const minMrpMinor = prodVariants.length
          ? Math.min(...prodVariants.map((v) => v.mrpMinor))
          : 0;
        const isOwnGym = r.sellerGymId === gymId || r.product.gymId === gymId;
        return {
          id: r.product.id,
          title: r.product.title,
          slug: r.product.slug,
          brand: r.product.brand,
          category: r.product.category as ProductCategory,
          description: r.product.description,
          ingredients: r.product.ingredients,
          fssaiLicense: r.product.fssaiLicense,
          imagesJson: r.product.imagesJson,
          sellerId: r.product.sellerId,
          sellerName: r.sellerName,
          sellerVerifiedBadge: r.verifiedBadge,
          isOwnGym,
          supportsGymPickup: r.product.supportsGymPickup && isOwnGym,
          supportsSelfDelivery: r.product.supportsSelfDelivery && flags.phaseP2Enabled,
          supportsPlatformCourier:
            r.product.supportsPlatformCourier && flags.allowPlatformCourier,
          inStock: totalAvail > 0,
          startingPriceMinor: minPriceMinor,
          startingMrpMinor: minMrpMinor,
          avgRating: Number((r.product.avgRatingMilli / 1000).toFixed(2)),
          reviewCount: r.product.reviewCount,
          variants: prodVariants,
          isSponsored: false,
          badgeLabel: null as string | null,
        };
      })
      .filter((p) => p.variants.length > 0);

    const relevanceById = new Map<string, number>();
    if (search) {
      for (const item of mapped) {
        relevanceById.set(
          item.id,
          usedFuzzyFallback
            ? scoreProductFuzzyRelevance(item, search)
            : scoreProductSearchRelevance(item, search)
        );
      }
    }

    // Sort according to active user mode (defaults to relevance + local-first)
    mapped.sort((a, b) => {
      if (a.inStock !== b.inStock) return a.inStock ? -1 : 1;
      if (sortMode === 'PRICE_ASC') {
        if (a.startingPriceMinor !== b.startingPriceMinor) {
          return a.startingPriceMinor - b.startingPriceMinor;
        }
        return b.avgRating - a.avgRating;
      }
      if (sortMode === 'PRICE_DESC') {
        if (a.startingPriceMinor !== b.startingPriceMinor) {
          return b.startingPriceMinor - a.startingPriceMinor;
        }
        return b.avgRating - a.avgRating;
      }
      if (sortMode === 'RATING') {
        if (b.avgRating !== a.avgRating) return b.avgRating - a.avgRating;
        if (b.reviewCount !== a.reviewCount) return b.reviewCount - a.reviewCount;
        return a.isOwnGym === b.isOwnGym ? 0 : a.isOwnGym ? -1 : 1;
      }
      if (sortMode === 'DISCOUNT') {
        const discA = computeDiscountPct(a.startingPriceMinor, a.startingMrpMinor);
        const discB = computeDiscountPct(b.startingPriceMinor, b.startingMrpMinor);
        if (discB !== discA) return discB - discA;
        return b.avgRating - a.avgRating;
      }
      if (search) {
        const relDiff = (relevanceById.get(b.id) ?? 0) - (relevanceById.get(a.id) ?? 0);
        if (relDiff !== 0) return relDiff;
      }
      if (a.isOwnGym !== b.isOwnGym) return a.isOwnGym ? -1 : 1;
      return b.avgRating - a.avgRating;
    });

    const paged = mapped.slice((page - 1) * limit, page * limit);

    // Interleave sponsored slots ONLY when Central allowSponsoredAds is enabled
    const sponsoredMap = new Map(sponsoredRaw.map((s) => [s.productId, s]));
    const sponsoredSlots = mapped
      .filter((m) => sponsoredMap.has(m.id))
      .map((m) => ({
        ...m,
        isSponsored: true,
        badgeLabel: 'Sponsored',
        campaignId: sponsoredMap.get(m.id)!.campaignId,
      }));

    const catalogPayload = {
      flags,
      items: paged,
      total: mapped.length,
      sponsoredSlots,
      page,
      limit,
    };
    storefrontCatalogCache.set(cacheKey, catalogPayload);

    return {
      ...catalogPayload,
      loyalty,
    };
  }

  /**
   * Instant autocomplete suggestions across visible approved products, brands, and categories.
   * Supports exact multi-token matching, SKU/compact matching, and typo-tolerant fuzzy recovery.
   */
  async getSearchSuggestions(
    gymId: string,
    rawQuery?: string,
    scope?: 'OWN_GYM' | 'ALL',
    limitParam?: number
  ) {
    const flags = await getEffectiveFeatureFlags(gymId);
    const query = (rawQuery || '').trim();
    const limit = Math.min(20, Math.max(1, limitParam || 10));
    if (!flags.phaseP1Enabled) {
      return {
        query,
        matchMode: 'EXACT' as const,
        totalAvailableCount: 0,
        products: [],
        fallbackProducts: [],
        brands: [],
        categories: [],
        querySuggestions: [],
        trending: [],
      };
    }

    const search = query.toLowerCase();
    const allowCrossGym = flags.phaseP3Enabled && scope !== 'OWN_GYM';
    const flagsSig = `${Number(flags.phaseP1Enabled)}${Number(flags.phaseP2Enabled)}${Number(flags.phaseP3Enabled)}`;
    const cacheKey = `sugg|${gymId}|${flagsSig}|${allowCrossGym ? 'ALL' : 'OWN'}|${search}|${limit}`;

    const cached = searchSuggestionsCache.get(cacheKey);
    if (cached) return cached;

    const toSuggestionEntry = (
      r: {
        product: typeof marketplaceProducts.$inferSelect;
        sellerGymId: string | null;
        sellerName: string;
      },
      variantsByProduct: Map<string, Array<typeof marketplaceProductVariants.$inferSelect>>,
      score: number
    ) => {
      const prodVariants = variantsByProduct.get(r.product.id) || [];
      if (prodVariants.length === 0) return null;
      const { variant: pickedVariant, variantMatchedQuery } = selectBestMatchingVariant(
        prodVariants,
        search
      );
      const minPriceMinor = Math.min(...prodVariants.map((v) => v.priceMinor));
      const minMrpMinor = Math.min(...prodVariants.map((v) => v.mrpMinor));
      const displayPriceMinor = variantMatchedQuery ? pickedVariant.priceMinor : minPriceMinor;
      const displayMrpMinor = variantMatchedQuery ? pickedVariant.mrpMinor : minMrpMinor;
      const totalAvail = prodVariants.reduce(
        (sum, v) => sum + Math.max(0, v.stockQty - v.reservedQty),
        0
      );
      const pickedAvail = Math.max(0, pickedVariant.stockQty - pickedVariant.reservedQty);
      const packLabel =
        [pickedVariant.sizeLabel, pickedVariant.flavour].filter(Boolean).join(' · ') ||
        r.product.brand;
      const isOwnGym = r.sellerGymId === gymId || r.product.gymId === gymId;
      const avgRating = Number((r.product.avgRatingMilli / 1000).toFixed(2));

      return {
        score,
        item: {
          id: r.product.id,
          title: r.product.title,
          brand: r.product.brand,
          category: r.product.category as ProductCategory,
          imageUrl: r.product.imagesJson?.[0] || null,
          startingPriceMinor: displayPriceMinor,
          startingMrpMinor: displayMrpMinor,
          discountPct: computeDiscountPct(displayPriceMinor, displayMrpMinor),
          inStock: variantMatchedQuery ? pickedAvail > 0 : totalAvail > 0,
          isOwnGym,
          supportsGymPickup: r.product.supportsGymPickup && isOwnGym,
          avgRating,
          reviewCount: r.product.reviewCount,
          defaultVariantId: pickedVariant.id,
          packLabel,
          sellerName: r.sellerName,
        },
      };
    };

    const scopeConditions = buildStorefrontConditions(gymId, allowCrossGym);
    const catalogRows = await db
      .select({
        product: marketplaceProducts,
        sellerGymId: marketplaceSellers.gymId,
        sellerName: marketplaceSellers.displayName,
      })
      .from(marketplaceProducts)
      .innerJoin(marketplaceSellers, eq(marketplaceProducts.sellerId, marketplaceSellers.id))
      .where(and(...scopeConditions))
      .orderBy(desc(marketplaceProducts.avgRatingMilli), desc(marketplaceProducts.createdAt))
      .limit(100);

    const totalAvailableCount = catalogRows.length;
    const allVariantsByProduct = await loadActiveVariantsByProduct(
      catalogRows.map((r) => r.product.id)
    );

    let matchMode: 'EXACT' | 'FUZZY' = 'EXACT';
    let matchedRows = catalogRows;

    if (search) {
      const exactConditions = buildStorefrontConditions(gymId, allowCrossGym, undefined, search);
      matchedRows = await db
        .select({
          product: marketplaceProducts,
          sellerGymId: marketplaceSellers.gymId,
          sellerName: marketplaceSellers.displayName,
        })
        .from(marketplaceProducts)
        .innerJoin(marketplaceSellers, eq(marketplaceProducts.sellerId, marketplaceSellers.id))
        .where(and(...exactConditions))
        .orderBy(desc(marketplaceProducts.avgRatingMilli), desc(marketplaceProducts.createdAt))
        .limit(40);
    }

    const matchedVariantsByProduct =
      matchedRows === catalogRows
        ? allVariantsByProduct
        : await loadActiveVariantsByProduct(matchedRows.map((r) => r.product.id));

    let ranked = matchedRows
      .map((r) => {
        const prodVariants = matchedVariantsByProduct.get(r.product.id) || [];
        const totalAvail = prodVariants.reduce(
          (sum, v) => sum + Math.max(0, v.stockQty - v.reservedQty),
          0
        );
        const isOwnGym = r.sellerGymId === gymId || r.product.gymId === gymId;
        const avgRating = Number((r.product.avgRatingMilli / 1000).toFixed(2));
        const score = search
          ? scoreProductSearchRelevance(
              {
                title: r.product.title,
                brand: r.product.brand,
                category: r.product.category,
                sellerName: r.sellerName,
                ingredients: r.product.ingredients,
                description: r.product.description,
                variants: prodVariants,
              },
              search
            ) +
            (totalAvail > 0 ? 5 : 0) +
            (isOwnGym ? 3 : 0)
          : (isOwnGym ? 20 : 0) + (totalAvail > 0 ? 10 : 0) + avgRating;
        return toSuggestionEntry(r, matchedVariantsByProduct, score);
      })
      .filter((entry): entry is NonNullable<typeof entry> => entry !== null)
      .sort((a, b) => b.score - a.score);

    // Fuzzy typo-tolerant fallback when strict SQL match finds nothing
    if (search && ranked.length === 0 && catalogRows.length > 0) {
      const fuzzyCandidates = catalogRows
        .map((r) => {
          const prodVariants = allVariantsByProduct.get(r.product.id) || [];
          const fuzzyScore = scoreProductFuzzyRelevance(
            {
              title: r.product.title,
              brand: r.product.brand,
              category: r.product.category,
              sellerName: r.sellerName,
              variants: prodVariants,
            },
            search
          );
          if (fuzzyScore <= 0) return null;
          const totalAvail = prodVariants.reduce(
            (sum, v) => sum + Math.max(0, v.stockQty - v.reservedQty),
            0
          );
          const isOwnGym = r.sellerGymId === gymId || r.product.gymId === gymId;
          return toSuggestionEntry(
            r,
            allVariantsByProduct,
            fuzzyScore + (totalAvail > 0 ? 5 : 0) + (isOwnGym ? 3 : 0)
          );
        })
        .filter((entry): entry is NonNullable<typeof entry> => entry !== null)
        .sort((a, b) => b.score - a.score);

      if (fuzzyCandidates.length > 0) {
        matchMode = 'FUZZY';
        ranked = fuzzyCandidates;
      }
    }

    const products = ranked.slice(0, limit).map((entry) => entry.item);

    const fallbackProducts =
      search && products.length === 0
        ? catalogRows
            .map((r) => {
              const prodVariants = allVariantsByProduct.get(r.product.id) || [];
              const totalAvail = prodVariants.reduce(
                (sum, v) => sum + Math.max(0, v.stockQty - v.reservedQty),
                0
              );
              const isOwnGym = r.sellerGymId === gymId || r.product.gymId === gymId;
              return toSuggestionEntry(
                r,
                allVariantsByProduct,
                (isOwnGym ? 20 : 0) + (totalAvail > 0 ? 10 : 0)
              );
            })
            .filter((entry): entry is NonNullable<typeof entry> => entry !== null)
            .sort((a, b) => b.score - a.score)
            .slice(0, 6)
            .map((entry) => entry.item)
        : [];

    const brands: string[] = [];
    const seenBrands = new Set<string>();
    for (const entry of ranked) {
      const b = entry.item.brand.trim();
      const key = b.toLowerCase();
      if (b && !seenBrands.has(key)) {
        seenBrands.add(key);
        brands.push(b);
      }
      if (brands.length >= 6) break;
    }

    const categorySet = new Set<string>();
    const synonymCats = search ? expandSynonymCategories(search) : [];
    for (const cat of synonymCats) categorySet.add(cat);
    for (const entry of ranked) {
      categorySet.add(entry.item.category);
    }
    if (!search) {
      for (const cat of PRODUCT_CATEGORIES) {
        categorySet.add(cat);
      }
    }

    // Build crisp query autocompletions strictly from live DB products, brands, and variants
    const querySuggSet = new Map<string, string>();
    const addQuerySugg = (rawTerm: string) => {
      const clean = rawTerm.trim();
      if (!clean) return;
      const lower = clean.toLowerCase();
      if (lower === search) return;
      if (!querySuggSet.has(lower)) querySuggSet.set(lower, clean);
    };

    for (const entry of ranked) {
      addQuerySugg(entry.item.title);
      if (entry.item.brand) {
        addQuerySugg(entry.item.brand);
        if (!entry.item.title.toLowerCase().includes(entry.item.brand.toLowerCase())) {
          addQuerySugg(`${entry.item.brand} ${entry.item.title}`);
        }
      }
      const rawVariants =
        (matchMode === 'FUZZY' ? allVariantsByProduct : matchedVariantsByProduct).get(entry.item.id) || [];
      for (const v of rawVariants.slice(0, 2)) {
        if (v.flavour && !entry.item.title.toLowerCase().includes(v.flavour.toLowerCase())) {
          addQuerySugg(`${entry.item.title} ${v.flavour}`);
        }
      }
    }
    const querySuggestions = Array.from(querySuggSet.values()).slice(0, 6);

    // Derive Popular / Trending strictly from real DB products, brands & active categories
    const trendingMap = new Map<string, string>();
    const addTrending = (rawTerm: string) => {
      const clean = rawTerm.trim();
      if (!clean) return;
      const lower = clean.toLowerCase();
      if (!trendingMap.has(lower)) trendingMap.set(lower, clean);
    };

    for (const entry of ranked) {
      addTrending(entry.item.title);
      if (entry.item.brand) addTrending(entry.item.brand);
    }
    for (const entry of ranked) {
      const catLabel = CATEGORY_DISPLAY_LABELS[entry.item.category as ProductCategory];
      if (catLabel) addTrending(catLabel);
    }
    const trending = Array.from(trendingMap.values()).slice(0, 6);

    const payload = {
      query,
      matchMode,
      totalAvailableCount,
      products,
      fallbackProducts,
      brands,
      categories: Array.from(categorySet).slice(0, 5),
      querySuggestions,
      trending,
    };

    searchSuggestionsCache.set(cacheKey, payload);
    return payload;
  }

  async getProductDetail(gymId: string, productId: string) {
    const [row] = await db
      .select({
        product: marketplaceProducts,
        sellerName: marketplaceSellers.displayName,
        verifiedBadge: marketplaceSellers.verifiedBadge,
        sellerGymId: marketplaceSellers.gymId,
      })
      .from(marketplaceProducts)
      .innerJoin(marketplaceSellers, eq(marketplaceProducts.sellerId, marketplaceSellers.id))
      .where(eq(marketplaceProducts.id, productId))
      .limit(1);

    if (!row) throw AppError.notFound('Product not found.');

    const flags = await getEffectiveFeatureFlags(gymId);
    const isOwnGym = row.sellerGymId === gymId || row.product.gymId === gymId;
    const detailCacheKey = `${productId}|${isOwnGym ? 1 : 0}|${flags.phaseP2Enabled ? 1 : 0}|${flags.allowPlatformCourier ? 1 : 0}`;
    const cachedDetail = productDetailCache.get(detailCacheKey);
    if (cachedDetail) return cachedDetail;

    const [variants, reviews] = await Promise.all([
      db
        .select()
        .from(marketplaceProductVariants)
        .where(
          and(
            eq(marketplaceProductVariants.productId, productId),
            eq(marketplaceProductVariants.isActive, true)
          )
        ),
      db
        .select({
          id: marketplaceReviews.id,
          rating: marketplaceReviews.rating,
          title: marketplaceReviews.title,
          comment: marketplaceReviews.comment,
          createdAt: marketplaceReviews.createdAt,
          reviewerName: gymMembers.fullName,
        })
        .from(marketplaceReviews)
        .innerJoin(gymMembers, eq(marketplaceReviews.memberId, gymMembers.id))
        .where(
          and(
            eq(marketplaceReviews.productId, productId),
            eq(marketplaceReviews.status, 'PUBLISHED')
          )
        )
        .orderBy(desc(marketplaceReviews.createdAt))
        .limit(25),
    ]);

    const detailDto = {
      id: row.product.id,
      title: row.product.title,
      brand: row.product.brand,
      category: row.product.category,
      description: row.product.description,
      ingredients: row.product.ingredients,
      fssaiLicense: row.product.fssaiLicense,
      nutritionInfoJson: row.product.nutritionInfoJson,
      imagesJson: row.product.imagesJson,
      sellerId: row.product.sellerId,
      sellerName: row.sellerName,
      sellerVerifiedBadge: row.verifiedBadge,
      isOwnGym,
      supportsGymPickup: row.product.supportsGymPickup && isOwnGym,
      supportsSelfDelivery: row.product.supportsSelfDelivery && flags.phaseP2Enabled,
      supportsPlatformCourier: row.product.supportsPlatformCourier && flags.allowPlatformCourier,
      avgRating: Number((row.product.avgRatingMilli / 1000).toFixed(2)),
      reviewCount: row.product.reviewCount,
      variants: variants.map((v) => ({
        id: v.id,
        sku: v.sku,
        flavour: v.flavour,
        sizeLabel: v.sizeLabel,
        mrpMinor: v.mrpMinor,
        priceMinor: v.priceMinor,
        gstRateBps: v.gstRateBps,
        availableQty: Math.max(0, v.stockQty - v.reservedQty),
        batchNumber: v.batchNumber,
        expiryDate: v.expiryDate,
      })),
      reviews,
    };
    productDetailCache.set(detailCacheKey, detailDto);
    return detailDto;
  }

  private async ensureActiveCart(gymId: string, memberId: string) {
    const [existing] = await db
      .select()
      .from(marketplaceCarts)
      .where(
        and(
          eq(marketplaceCarts.gymId, gymId),
          eq(marketplaceCarts.memberId, memberId),
          eq(marketplaceCarts.status, 'ACTIVE')
        )
      )
      .limit(1);
    if (existing) return existing;

    const [created] = await db
      .insert(marketplaceCarts)
      .values({ gymId, memberId, status: 'ACTIVE' })
      .returning();
    return created!;
  }

  async getCart(gymId: string, memberId: string) {
    const cart = await this.ensureActiveCart(gymId, memberId);
    const items = await db
      .select({
        cartItemId: marketplaceCartItems.id,
        qty: marketplaceCartItems.qty,
        variant: marketplaceProductVariants,
        product: marketplaceProducts,
        sellerName: marketplaceSellers.displayName,
      })
      .from(marketplaceCartItems)
      .innerJoin(
        marketplaceProductVariants,
        eq(marketplaceCartItems.variantId, marketplaceProductVariants.id)
      )
      .innerJoin(marketplaceProducts, eq(marketplaceProductVariants.productId, marketplaceProducts.id))
      .innerJoin(marketplaceSellers, eq(marketplaceProducts.sellerId, marketplaceSellers.id))
      .where(eq(marketplaceCartItems.cartId, cart.id));

    const enriched = items.map((item) => {
      const availableQty = Math.max(0, item.variant.stockQty - item.variant.reservedQty);
      return {
        id: item.cartItemId,
        variantId: item.variant.id,
        productId: item.product.id,
        sellerId: item.product.sellerId,
        sellerName: item.sellerName,
        title: item.product.title,
        sku: item.variant.sku,
        flavour: item.variant.flavour,
        sizeLabel: item.variant.sizeLabel,
        imageUrl: item.product.imagesJson?.[0] || null,
        qty: item.qty,
        unitPriceMinor: item.variant.priceMinor,
        mrpMinor: item.variant.mrpMinor,
        lineTotalMinor: item.variant.priceMinor * item.qty,
        availableQty,
        supportsGymPickup: item.product.supportsGymPickup && item.product.gymId === gymId,
        supportsSelfDelivery: item.product.supportsSelfDelivery,
        supportsPlatformCourier: item.product.supportsPlatformCourier,
      };
    });

    const subtotalMinor = enriched.reduce((sum, i) => sum + i.lineTotalMinor, 0);
    return {
      cartId: cart.id,
      items: enriched,
      subtotalMinor,
      totalItems: enriched.reduce((sum, i) => sum + i.qty, 0),
    };
  }

  async addToCart(gymId: string, memberId: string, variantId: string, qty: number) {
    if (!Number.isInteger(qty) || qty < 1 || qty > 20) {
      throw AppError.validation('Quantity must be between 1 and 20.');
    }

    const [variant] = await db
      .select({
        variant: marketplaceProductVariants,
        product: marketplaceProducts,
        seller: marketplaceSellers,
      })
      .from(marketplaceProductVariants)
      .innerJoin(marketplaceProducts, eq(marketplaceProductVariants.productId, marketplaceProducts.id))
      .innerJoin(marketplaceSellers, eq(marketplaceProducts.sellerId, marketplaceSellers.id))
      .where(eq(marketplaceProductVariants.id, variantId))
      .limit(1);

    if (!variant) throw AppError.notFound('Product variant not found.');
    if (variant.seller.status !== 'APPROVED' || variant.product.status !== 'LIVE') {
      throw AppError.conflict('This product is currently unavailable for purchase.');
    }

    const cart = await this.ensureActiveCart(gymId, memberId);
    const [existingItem] = await db
      .select()
      .from(marketplaceCartItems)
      .where(
        and(eq(marketplaceCartItems.cartId, cart.id), eq(marketplaceCartItems.variantId, variantId))
      )
      .limit(1);

    const desiredQty = (existingItem?.qty || 0) + qty;
    const available = Math.max(0, variant.variant.stockQty - variant.variant.reservedQty);
    if (desiredQty > available) {
      throw AppError.conflict(`Only ${available} unit(s) available in stock.`);
    }

    if (existingItem) {
      await db
        .update(marketplaceCartItems)
        .set({ qty: desiredQty, updatedAt: new Date() })
        .where(eq(marketplaceCartItems.id, existingItem.id));
    } else {
      await db.insert(marketplaceCartItems).values({
        cartId: cart.id,
        variantId,
        qty: desiredQty,
      });
    }

    return this.getCart(gymId, memberId);
  }

  async updateCartItem(gymId: string, memberId: string, itemId: string, qty: number) {
    const cart = await this.ensureActiveCart(gymId, memberId);
    const [item] = await db
      .select()
      .from(marketplaceCartItems)
      .where(and(eq(marketplaceCartItems.id, itemId), eq(marketplaceCartItems.cartId, cart.id)))
      .limit(1);
    if (!item) throw AppError.notFound('Cart item not found.');

    if (qty <= 0) {
      await db.delete(marketplaceCartItems).where(eq(marketplaceCartItems.id, item.id));
      return this.getCart(gymId, memberId);
    }

    const [variant] = await db
      .select()
      .from(marketplaceProductVariants)
      .where(eq(marketplaceProductVariants.id, item.variantId))
      .limit(1);
    const available = variant ? Math.max(0, variant.stockQty - variant.reservedQty) : 0;
    if (qty > available) {
      throw AppError.conflict(`Only ${available} unit(s) available in stock.`);
    }

    await db
      .update(marketplaceCartItems)
      .set({ qty, updatedAt: new Date() })
      .where(eq(marketplaceCartItems.id, item.id));

    return this.getCart(gymId, memberId);
  }

  async removeCartItem(gymId: string, memberId: string, itemId: string) {
    const cart = await this.ensureActiveCart(gymId, memberId);
    await db
      .delete(marketplaceCartItems)
      .where(and(eq(marketplaceCartItems.id, itemId), eq(marketplaceCartItems.cartId, cart.id)));
    return this.getCart(gymId, memberId);
  }

  private async buildDirectCheckoutCart(
    gymId: string,
    directItems: Array<{ variantId: string; qty: number }>
  ) {
    const qtyByVariant = new Map<string, number>();
    for (const item of directItems) {
      if (!Number.isInteger(item.qty) || item.qty < 1 || item.qty > 20) {
        throw AppError.validation('Quantity must be between 1 and 20.');
      }
      qtyByVariant.set(item.variantId, (qtyByVariant.get(item.variantId) || 0) + item.qty);
    }

    const variantIds = Array.from(qtyByVariant.keys());
    const rows = await db
      .select({
        variant: marketplaceProductVariants,
        product: marketplaceProducts,
        sellerName: marketplaceSellers.displayName,
        sellerStatus: marketplaceSellers.status,
      })
      .from(marketplaceProductVariants)
      .innerJoin(marketplaceProducts, eq(marketplaceProductVariants.productId, marketplaceProducts.id))
      .innerJoin(marketplaceSellers, eq(marketplaceProducts.sellerId, marketplaceSellers.id))
      .where(inArray(marketplaceProductVariants.id, variantIds));

    if (rows.length !== variantIds.length) {
      throw AppError.notFound('Selected product variant was not found.');
    }

    const enriched = rows.map((row) => {
      const qty = qtyByVariant.get(row.variant.id) || 1;
      if (row.sellerStatus !== 'APPROVED' || row.product.status !== 'LIVE') {
        throw AppError.conflict(`"${row.product.title}" is currently unavailable for purchase.`);
      }
      const availableQty = Math.max(0, row.variant.stockQty - row.variant.reservedQty);
      if (qty > availableQty) {
        throw AppError.conflict(`Only ${availableQty} unit(s) available for "${row.product.title}".`);
      }
      return {
        id: `direct-${row.variant.id}`,
        variantId: row.variant.id,
        productId: row.product.id,
        sellerId: row.product.sellerId,
        sellerName: row.sellerName,
        title: row.product.title,
        sku: row.variant.sku,
        flavour: row.variant.flavour,
        sizeLabel: row.variant.sizeLabel,
        imageUrl: row.product.imagesJson?.[0] || null,
        qty,
        unitPriceMinor: row.variant.priceMinor,
        mrpMinor: row.variant.mrpMinor,
        lineTotalMinor: row.variant.priceMinor * qty,
        availableQty,
        supportsGymPickup: row.product.supportsGymPickup && row.product.gymId === gymId,
        supportsSelfDelivery: row.product.supportsSelfDelivery,
        supportsPlatformCourier: row.product.supportsPlatformCourier,
      };
    });

    const subtotalMinor = enriched.reduce((sum, i) => sum + i.lineTotalMinor, 0);
    return {
      cartId: null,
      items: enriched,
      subtotalMinor,
      totalItems: enriched.reduce((sum, i) => sum + i.qty, 0),
    };
  }

  async previewCheckout(
    gymId: string,
    memberId: string,
    params: {
      redeemCoins?: number;
      fulfilmentMode?: 'GYM_PICKUP' | 'SELLER_SELF_DELIVERY' | 'PLATFORM_COURIER';
      directItems?: Array<{ variantId: string; qty: number }>;
    }
  ) {
    const cart = params.directItems?.length
      ? await this.buildDirectCheckoutCart(gymId, params.directItems)
      : await this.getCart(gymId, memberId);
    if (cart.items.length === 0) {
      throw AppError.validation('Your cart is empty.');
    }

    const loyaltyBal = await this.getMemberCoinAndXpBalance(gymId, memberId);
    const loyaltyRule = await this.getEffectiveLoyaltyRule(gymId);

    let streakDays = 0;
    try {
      const dash = await dashboardService.getDashboardData(gymId, memberId);
      streakDays = dash.attendanceSummary?.streakDays || 0;
    } catch {
      streakDays = 0;
    }

    const discounts = calculateCheckoutDiscounts({
      subtotalMinor: cart.subtotalMinor,
      streakDays,
      availableCoins: loyaltyBal.coinBalance,
      requestedCoins: params.redeemCoins || 0,
      maxCoinRedeemBps: loyaltyRule.maxCoinRedeemBps,
      streakTiers: loyaltyRule.streakDiscountTiersJson || [],
      xpPer100Inr: loyaltyRule.xpPer100Inr,
      coinsPer100Inr: loyaltyRule.coinsPer100Inr,
    });

    const distinctSellerCount = new Set(cart.items.map((i: any) => i.sellerId)).size;
    const shippingMinor = calculateShippingMinor(distinctSellerCount, params.fulfilmentMode);

    const totalMinor = Math.max(
      100,
      cart.subtotalMinor - discounts.streakDiscountMinor - discounts.coinDiscountMinor + shippingMinor
    );

    const companyUpi = await getPrimaryCompanyUpiAccount();
    const upiIntentUrl = buildCompanyUpiIntent({
      upiVpa: companyUpi.upiVpa,
      beneficiaryName: companyUpi.beneficiaryName,
      amountMinor: totalMinor,
      transactionNote: `GymDeck Shop Checkout`,
      orderRef: `CHK-${memberId.slice(0, 8)}`,
    });

    const flags = await getEffectiveFeatureFlags(gymId);

    return {
      cart,
      streakDays,
      availableCoins: loyaltyBal.coinBalance,
      ...discounts,
      shippingMinor,
      totalMinor,
      flags,
      youpiEnabled: Boolean(config.YOUPI_ENABLED),
      allowedPaymentMethods: [
        ...(config.YOUPI_ENABLED ? ['YOUPI_UPI'] : []),
        ...(params.fulfilmentMode && params.fulfilmentMode !== 'GYM_PICKUP' ? ['COD'] : []),
        ...(params.fulfilmentMode === 'GYM_PICKUP' || !params.fulfilmentMode ? ['PAY_AT_COUNTER'] : []),
        ...(flags.phaseP2Enabled ? ['COMPANY_UPI', 'COMPANY_BANK_TRANSFER'] : []),
      ],
      companyReceivingAccount: {
        ...companyUpi,
        upiIntentUrl,
      },
    };
  }
}

export const marketplaceShopService = new MarketplaceShopService();
