/**
 * GymDeck Marketplace — Catalog, Variant Inventory & Compliance Moderation Service
 */

import { and, desc, eq, inArray } from 'drizzle-orm';
import { db } from '../../shared/database';
import {
  marketplaceModerationLogs,
  marketplaceProductVariants,
  marketplaceProducts,
  marketplaceSellers,
} from '../../shared/database/schema';
import { AppError } from '../../shared/errors';
import {
  PRODUCT_CATEGORIES,
  ProductCategory,
  ProductStatus,
  scanProductCompliance,
  slugifyTitle,
} from './types';
import { emitMarketplaceNotification } from './notificationHelper';
import {
  invalidateMarketplaceCatalogCaches,
  marketplaceRealtimeHub,
} from './cacheAndEvents';

export interface CreateProductInput {
  sellerId: string;
  gymId?: string | null;
  title: string;
  brand: string;
  category: ProductCategory;
  description: string;
  ingredients?: string | null;
  fssaiLicense?: string | null;
  nutritionInfoJson?: Record<string, unknown>;
  imagesJson?: string[];
  supportsGymPickup?: boolean;
  supportsSelfDelivery?: boolean;
  supportsPlatformCourier?: boolean;
  autoSubmit?: boolean;
  variants?: Array<UpsertVariantInput>;
}

export interface UpsertVariantInput {
  variantId?: string;
  sku: string;
  flavour?: string | null;
  sizeLabel?: string | null;
  mrpMinor: number;
  priceMinor: number;
  gstRateBps?: number;
  hsnCode?: string | null;
  weightGrams?: number;
  stockQty: number;
  batchNumber?: string | null;
  expiryDate?: string | null;
}

export function toProductDto(
  product: typeof marketplaceProducts.$inferSelect,
  variants: Array<typeof marketplaceProductVariants.$inferSelect>
) {
  return {
    id: product.id,
    sellerId: product.sellerId,
    gymId: product.gymId,
    title: product.title,
    slug: product.slug,
    brand: product.brand,
    category: product.category as ProductCategory,
    description: product.description,
    ingredients: product.ingredients,
    fssaiLicense: product.fssaiLicense,
    nutritionInfoJson: product.nutritionInfoJson,
    imagesJson: product.imagesJson,
    status: product.status as ProductStatus,
    moderationReason: product.moderationReason,
    moderatedAt: product.moderatedAt,
    supportsGymPickup: product.supportsGymPickup,
    supportsSelfDelivery: product.supportsSelfDelivery,
    supportsPlatformCourier: product.supportsPlatformCourier,
    avgRating: Number((product.avgRatingMilli / 1000).toFixed(2)),
    reviewCount: product.reviewCount,
    variants: variants.map((v) => ({
      id: v.id,
      sku: v.sku,
      flavour: v.flavour,
      sizeLabel: v.sizeLabel,
      mrpMinor: v.mrpMinor,
      priceMinor: v.priceMinor,
      gstRateBps: v.gstRateBps,
      hsnCode: v.hsnCode,
      weightGrams: v.weightGrams,
      stockQty: v.stockQty,
      reservedQty: v.reservedQty,
      availableQty: Math.max(0, v.stockQty - v.reservedQty),
      batchNumber: v.batchNumber,
      expiryDate: v.expiryDate,
      isActive: v.isActive,
    })),
    createdAt: product.createdAt,
    updatedAt: product.updatedAt,
  };
}

export class MarketplaceCatalogService {
  private async assertSellerCanList(sellerId: string) {
    const [seller] = await db
      .select()
      .from(marketplaceSellers)
      .where(eq(marketplaceSellers.id, sellerId))
      .limit(1);
    if (!seller) throw AppError.notFound('Seller profile not found.');
    if (seller.status === 'SUSPENDED') {
      throw AppError.forbidden('Suspended sellers cannot modify products.');
    }
    if (seller.status !== 'APPROVED') {
      throw AppError.forbidden(
        'Your seller account is awaiting GymDeck Central approval. Catalog access unlocks once approved.'
      );
    }
    return seller;
  }

  async createProduct(input: CreateProductInput) {
    const seller = await this.assertSellerCanList(input.sellerId);
    if (!PRODUCT_CATEGORIES.includes(input.category)) {
      throw AppError.validation(`Unsupported category '${input.category}'.`);
    }

    const compliance = scanProductCompliance({
      title: input.title,
      description: input.description,
      category: input.category,
      ingredients: input.ingredients,
      fssaiLicense: input.fssaiLicense || seller.fssaiNumber,
      variants: input.variants,
    });
    if (compliance.hardBlocked) {
      throw AppError.validation(compliance.reasons.join(' '), { flags: compliance.flags });
    }

    const created = await db.transaction(async (tx) => {
      const [product] = await tx
        .insert(marketplaceProducts)
        .values({
          sellerId: seller.id,
          gymId: input.gymId ?? seller.gymId,
          title: input.title.trim(),
          slug: slugifyTitle(input.title),
          brand: input.brand.trim(),
          category: input.category,
          description: input.description.trim(),
          ingredients: input.ingredients?.trim() || null,
          fssaiLicense: (input.fssaiLicense || seller.fssaiNumber)?.trim() || null,
          nutritionInfoJson: input.nutritionInfoJson || {},
          imagesJson: input.imagesJson || [],
          status: 'DRAFT',
          supportsGymPickup: input.supportsGymPickup ?? (seller.sellerType === 'GYM_OWNER'),
          supportsSelfDelivery: input.supportsSelfDelivery ?? false,
          supportsPlatformCourier: input.supportsPlatformCourier ?? false,
        })
        .returning();

      if (input.variants?.length) {
        for (const v of input.variants) {
          this.validateVariantInput(v);
          await tx.insert(marketplaceProductVariants).values({
            productId: product!.id,
            sku: v.sku.trim(),
            flavour: v.flavour?.trim() || null,
            sizeLabel: v.sizeLabel?.trim() || null,
            mrpMinor: v.mrpMinor,
            priceMinor: v.priceMinor,
            gstRateBps: v.gstRateBps ?? 1800,
            hsnCode: v.hsnCode?.trim() || null,
            weightGrams: v.weightGrams ?? 0,
            stockQty: v.stockQty,
            reservedQty: 0,
            batchNumber: v.batchNumber?.trim() || null,
            expiryDate: v.expiryDate || null,
          });
        }
      }
      return product!;
    });

    if (input.autoSubmit && input.variants?.length) {
      return this.submitForModeration(seller.id, created.id);
    }

    invalidateMarketplaceCatalogCaches();
    marketplaceRealtimeHub.publish({
      type: 'product.created',
      gymId: input.gymId ?? seller.gymId,
      sellerId: seller.id,
      productId: created.id,
      status: 'DRAFT',
      meta: { title: created.title },
    });

    return this.getProductDetailForSeller(seller.id, created.id);
  }

  private validateVariantInput(v: UpsertVariantInput) {
    if (!Number.isInteger(v.priceMinor) || v.priceMinor <= 0) {
      throw AppError.validation(`Variant ${v.sku}: priceMinor must be positive.`);
    }
    if (!Number.isInteger(v.mrpMinor) || v.mrpMinor < v.priceMinor) {
      throw AppError.validation(`Variant ${v.sku}: mrpMinor must be >= priceMinor.`);
    }
    if (!Number.isInteger(v.stockQty) || v.stockQty < 0) {
      throw AppError.validation(`Variant ${v.sku}: stockQty cannot be negative.`);
    }
  }

  async upsertVariant(sellerId: string, productId: string, input: UpsertVariantInput) {
    await this.assertSellerCanList(sellerId);
    this.validateVariantInput(input);

    const [product] = await db
      .select()
      .from(marketplaceProducts)
      .where(and(eq(marketplaceProducts.id, productId), eq(marketplaceProducts.sellerId, sellerId)))
      .limit(1);
    if (!product) throw AppError.notFound('Product not found for seller.');

    if (input.variantId) {
      const [updated] = await db
        .update(marketplaceProductVariants)
        .set({
          sku: input.sku.trim(),
          flavour: input.flavour?.trim() || null,
          sizeLabel: input.sizeLabel?.trim() || null,
          mrpMinor: input.mrpMinor,
          priceMinor: input.priceMinor,
          gstRateBps: input.gstRateBps ?? 1800,
          hsnCode: input.hsnCode?.trim() || null,
          weightGrams: input.weightGrams ?? 0,
          stockQty: input.stockQty,
          batchNumber: input.batchNumber?.trim() || null,
          expiryDate: input.expiryDate || null,
          updatedAt: new Date(),
        })
        .where(
          and(
            eq(marketplaceProductVariants.id, input.variantId),
            eq(marketplaceProductVariants.productId, product.id)
          )
        )
        .returning();
      if (!updated) throw AppError.notFound('Variant not found.');
      await this.syncProductAvailability(product.id);
      invalidateMarketplaceCatalogCaches();
      marketplaceRealtimeHub.publish({
        type: 'product.stock_updated',
        gymId: product.gymId,
        sellerId: product.sellerId,
        productId: product.id,
        status: product.status,
      });
      return updated;
    }

    const [inserted] = await db
      .insert(marketplaceProductVariants)
      .values({
        productId: product.id,
        sku: input.sku.trim(),
        flavour: input.flavour?.trim() || null,
        sizeLabel: input.sizeLabel?.trim() || null,
        mrpMinor: input.mrpMinor,
        priceMinor: input.priceMinor,
        gstRateBps: input.gstRateBps ?? 1800,
        hsnCode: input.hsnCode?.trim() || null,
        weightGrams: input.weightGrams ?? 0,
        stockQty: input.stockQty,
        reservedQty: 0,
        batchNumber: input.batchNumber?.trim() || null,
        expiryDate: input.expiryDate || null,
      })
      .returning();

    await this.syncProductAvailability(product.id);
    invalidateMarketplaceCatalogCaches();
    marketplaceRealtimeHub.publish({
      type: 'product.stock_updated',
      gymId: product.gymId,
      sellerId: product.sellerId,
      productId: product.id,
      status: product.status,
    });
    return inserted!;
  }

  /**
   * AUD-05: Sync LIVE <-> OUT_OF_STOCK when variant stock is replenished or depleted.
   */
  async syncProductAvailability(productId: string): Promise<void> {
    const [product] = await db
      .select({ status: marketplaceProducts.status })
      .from(marketplaceProducts)
      .where(eq(marketplaceProducts.id, productId))
      .limit(1);
    if (!product || !['LIVE', 'OUT_OF_STOCK'].includes(product.status)) return;

    const variants = await db
      .select({
        stockQty: marketplaceProductVariants.stockQty,
        reservedQty: marketplaceProductVariants.reservedQty,
        isActive: marketplaceProductVariants.isActive,
      })
      .from(marketplaceProductVariants)
      .where(eq(marketplaceProductVariants.productId, productId));

    const avail = variants
      .filter((v) => v.isActive)
      .reduce((sum, v) => sum + Math.max(0, v.stockQty - v.reservedQty), 0);

    const nextStatus: ProductStatus = avail > 0 ? 'LIVE' : 'OUT_OF_STOCK';
    if (nextStatus !== product.status) {
      await db
        .update(marketplaceProducts)
        .set({ status: nextStatus, updatedAt: new Date() })
        .where(eq(marketplaceProducts.id, productId));
      invalidateMarketplaceCatalogCaches();
    }
  }

  /**
   * Submit product to Central Moderation Queue (`DRAFT | REJECTED -> PENDING_REVIEW`).
   * Requires APPROVED seller status and passing supplement compliance checks.
   */
  async submitForModeration(sellerId: string, productId: string) {
    const seller = await this.assertSellerCanList(sellerId);
    if (seller.status !== 'APPROVED') {
      throw AppError.forbidden('Only approved sellers can submit products for listing review.');
    }

    const [product] = await db
      .select()
      .from(marketplaceProducts)
      .where(and(eq(marketplaceProducts.id, productId), eq(marketplaceProducts.sellerId, sellerId)))
      .limit(1);
    if (!product) throw AppError.notFound('Product not found.');

    const variants = await db
      .select()
      .from(marketplaceProductVariants)
      .where(eq(marketplaceProductVariants.productId, product.id));

    if (variants.length === 0) {
      throw AppError.validation('Add at least one SKU variant before submitting for review.');
    }

    const compliance = scanProductCompliance({
      title: product.title,
      description: product.description,
      category: product.category,
      ingredients: product.ingredients,
      fssaiLicense: product.fssaiLicense,
      variants: variants.map((v) => ({
        batchNumber: v.batchNumber,
        expiryDate: v.expiryDate ? String(v.expiryDate) : null,
      })),
    });

    if (!compliance.passed) {
      throw AppError.validation(compliance.reasons.join(' '), { flags: compliance.flags });
    }

    await db.transaction(async (tx) => {
      await tx
        .update(marketplaceProducts)
        .set({
          status: 'PENDING_REVIEW',
          moderationReason: null,
          updatedAt: new Date(),
        })
        .where(eq(marketplaceProducts.id, product.id));

      await tx.insert(marketplaceModerationLogs).values({
        entityType: 'PRODUCT',
        entityId: product.id,
        action: 'SUBMITTED_FOR_REVIEW',
        flagsTriggered: compliance.flags,
        actorType: seller.sellerType === 'GYM_OWNER' ? 'OWNER' : 'SELLER',
      });
    });

    invalidateMarketplaceCatalogCaches();
    marketplaceRealtimeHub.publish({
      type: 'product.submitted',
      gymId: product.gymId ?? seller.gymId,
      sellerId: seller.id,
      productId: product.id,
      status: 'PENDING_REVIEW',
      meta: { title: product.title, brand: product.brand, category: product.category },
    });

    return this.getProductDetailForSeller(seller.id, product.id);
  }

  /**
   * Central Admin moderation decision: APPROVE -> LIVE (or OUT_OF_STOCK), REJECT, or TAKE_DOWN.
   */
  async adminModerateProduct(params: {
    productId: string;
    adminId: string;
    action: 'APPROVE' | 'REJECT' | 'TAKE_DOWN';
    reason?: string;
  }) {
    const [product] = await db
      .select()
      .from(marketplaceProducts)
      .where(eq(marketplaceProducts.id, params.productId))
      .limit(1);
    if (!product) throw AppError.notFound('Product not found.');

    if ((params.action === 'REJECT' || params.action === 'TAKE_DOWN') && !params.reason?.trim()) {
      throw AppError.validation('Moderation reason is required when rejecting or taking down a product.');
    }

    const variants = await db
      .select()
      .from(marketplaceProductVariants)
      .where(eq(marketplaceProductVariants.productId, product.id));
    const totalAvailable = variants.reduce(
      (sum, v) => sum + Math.max(0, v.stockQty - v.reservedQty),
      0
    );

    const nextStatus: ProductStatus =
      params.action === 'APPROVE'
        ? totalAvailable > 0
          ? 'LIVE'
          : 'OUT_OF_STOCK'
        : params.action === 'REJECT'
          ? 'REJECTED'
          : 'TAKEN_DOWN';

    await db.transaction(async (tx) => {
      await tx
        .update(marketplaceProducts)
        .set({
          status: nextStatus,
          moderationReason: params.reason?.trim() || null,
          moderatedByAdminId: params.adminId,
          moderatedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(marketplaceProducts.id, product.id));

      await tx.insert(marketplaceModerationLogs).values({
        entityType: 'PRODUCT',
        entityId: product.id,
        action: params.action,
        reason: params.reason?.trim() || null,
        actorAdminId: params.adminId,
        actorType: 'ADMIN',
      });
    });

    const [seller] = await db
      .select()
      .from(marketplaceSellers)
      .where(eq(marketplaceSellers.id, product.sellerId))
      .limit(1);

    await emitMarketplaceNotification({
      gymId: product.gymId,
      recipientType: 'OWNER',
      recipientId: seller?.ownerUserId,
      type: `MARKETPLACE_PRODUCT_${nextStatus}`,
      title: `Product Moderation: ${product.title}`,
      body:
        params.action === 'APPROVE'
          ? `Your product "${product.title}" is now ${nextStatus} on the Shop.`
          : `Your product "${product.title}" was marked ${nextStatus}: ${params.reason}`,
      payload: { entityType: 'PRODUCT', entityId: product.id, status: nextStatus },
      priority: 'HIGH',
    });

    invalidateMarketplaceCatalogCaches();
    marketplaceRealtimeHub.publish({
      type: 'product.moderated',
      gymId: product.gymId ?? seller?.gymId,
      sellerId: product.sellerId,
      productId: product.id,
      status: nextStatus,
      meta: { title: product.title },
    });

    return toProductDto(
      { ...product, status: nextStatus, moderationReason: params.reason?.trim() || null },
      variants
    );
  }

  async getProductDetailForSeller(sellerId: string, productId: string) {
    const [product] = await db
      .select()
      .from(marketplaceProducts)
      .where(and(eq(marketplaceProducts.id, productId), eq(marketplaceProducts.sellerId, sellerId)))
      .limit(1);
    if (!product) throw AppError.notFound('Product not found.');

    const variants = await db
      .select()
      .from(marketplaceProductVariants)
      .where(eq(marketplaceProductVariants.productId, product.id));

    return toProductDto(product, variants);
  }

  async listSellerProducts(sellerId: string) {
    const products = await db
      .select()
      .from(marketplaceProducts)
      .where(eq(marketplaceProducts.sellerId, sellerId))
      .orderBy(desc(marketplaceProducts.updatedAt));

    if (!products.length) return [];
    const productIds = products.map((p) => p.id);
    const allVariants = await db
      .select()
      .from(marketplaceProductVariants)
      .where(inArray(marketplaceProductVariants.productId, productIds));

    const byProduct = new Map<string, typeof allVariants>();
    for (const v of allVariants) {
      const list = byProduct.get(v.productId) || [];
      list.push(v);
      byProduct.set(v.productId, list);
    }

    return products.map((p) => toProductDto(p, byProduct.get(p.id) || []));
  }

  async listProductsForAdmin(statusFilter?: string) {
    const baseQuery = db
      .select({
        product: marketplaceProducts,
        sellerName: marketplaceSellers.displayName,
        sellerType: marketplaceSellers.sellerType,
        sellerStatus: marketplaceSellers.status,
      })
      .from(marketplaceProducts)
      .innerJoin(marketplaceSellers, eq(marketplaceProducts.sellerId, marketplaceSellers.id));

    const filtered = statusFilter
      ? await baseQuery
          .where(eq(marketplaceProducts.status, statusFilter))
          .orderBy(desc(marketplaceProducts.updatedAt))
      : await baseQuery.orderBy(desc(marketplaceProducts.updatedAt));

    if (!filtered.length) return [];

    const variants = await db
      .select()
      .from(marketplaceProductVariants)
      .where(
        inArray(
          marketplaceProductVariants.productId,
          filtered.map((r) => r.product.id)
        )
      );

    const byProduct = new Map<string, typeof variants>();
    for (const v of variants) {
      const arr = byProduct.get(v.productId) || [];
      arr.push(v);
      byProduct.set(v.productId, arr);
    }

    return filtered.map((r) => ({
      ...toProductDto(r.product, byProduct.get(r.product.id) || []),
      sellerName: r.sellerName,
      sellerType: r.sellerType,
      sellerStatus: r.sellerStatus,
    }));
  }
}

export const marketplaceCatalogService = new MarketplaceCatalogService();
