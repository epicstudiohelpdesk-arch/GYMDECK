/**
 * GymDeck Marketplace — Member Storefront, Cart & Checkout Preview Service
 */

import { and, desc, eq, ilike, inArray, or, sql, SQL } from 'drizzle-orm';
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
  ProductCategory,
} from './types';
import { productDetailCache, storefrontCatalogCache } from './cacheAndEvents';
import { dashboardService } from '../member/dashboardService';

export interface StorefrontFilter {
  q?: string;
  category?: string;
  scope?: 'OWN_GYM' | 'ALL';
  page?: number;
  limit?: number;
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
    const allowCrossGym = flags.phaseP3Enabled && filter.scope !== 'OWN_GYM';
    const flagsSig = `${Number(flags.phaseP1Enabled)}${Number(flags.phaseP2Enabled)}${Number(flags.phaseP3Enabled)}${Number(flags.allowSponsoredAds)}${Number(flags.allowPlatformCourier)}`;
    const cacheKey = `${gymId}|${flagsSig}|${allowCrossGym ? 'ALL' : 'OWN'}|${filter.category || ''}|${search}|${page}|${limit}`;

    const cached = storefrontCatalogCache.get(cacheKey);
    if (cached) {
      return {
        ...cached,
        loyalty,
      };
    }

    const conditions: Array<SQL | undefined> = [
      eq(marketplaceSellers.status, 'APPROVED'),
      inArray(marketplaceProducts.status, ['LIVE', 'OUT_OF_STOCK']),
    ];

    if (!allowCrossGym) {
      conditions.push(or(eq(marketplaceSellers.gymId, gymId), eq(marketplaceProducts.gymId, gymId)));
    }
    if (filter.category) {
      conditions.push(eq(marketplaceProducts.category, filter.category));
    }
    if (search) {
      const pattern = `%${search}%`;
      conditions.push(
        or(
          ilike(marketplaceProducts.title, pattern),
          ilike(marketplaceProducts.brand, pattern),
          ilike(marketplaceProducts.category, pattern)
        )
      );
    }

    const [productRows, sponsoredRaw] = await Promise.all([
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

    const variants = productRows.length
      ? await db
          .select()
          .from(marketplaceProductVariants)
          .where(
            and(
              inArray(
                marketplaceProductVariants.productId,
                productRows.map((r) => r.product.id)
              ),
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

    // Local-first sort: own gym first -> in stock first -> rating desc
    mapped.sort((a, b) => {
      if (a.isOwnGym !== b.isOwnGym) return a.isOwnGym ? -1 : 1;
      if (a.inStock !== b.inStock) return a.inStock ? -1 : 1;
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

  async previewCheckout(
    gymId: string,
    memberId: string,
    params: { redeemCoins?: number; fulfilmentMode?: 'GYM_PICKUP' | 'SELLER_SELF_DELIVERY' | 'PLATFORM_COURIER' }
  ) {
    const cart = await this.getCart(gymId, memberId);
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
      allowedPaymentMethods: [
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
