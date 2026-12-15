/**
 * GymDeck Central — Marketplace Governance, Payment Verification, Payouts & Analytics Service
 */

import { desc, eq } from 'drizzle-orm';
import { db } from '../../shared/database';
import {
  gyms,
  marketplaceDisputes,
  marketplaceOrderItems,
  marketplaceOrders,
  marketplacePayments,
  marketplacePayouts,
  marketplaceProductVariants,
  marketplaceProducts,
  marketplaceReturns,
  marketplaceSellers,
} from '../../shared/database/schema';
import { getCentralDatabase, centralSchema } from '../../shared/central-database';
import { AppError } from '../../shared/errors';
import { encryptField, last4 } from '../../shared/security/fieldEncryption';
import {
  PRODUCT_CATEGORIES,
  ProductCategory,
  ProductStatus,
  scanProductCompliance,
  slugifyTitle,
  UPI_VPA_RE,
} from './types';
import { marketplaceFulfilmentService } from './fulfilmentService';
import { marketplaceSellerService } from './sellerService';
import { marketplaceMediaService } from './mediaService';
import {
  invalidateMarketplaceCatalogCaches,
  invalidateMarketplaceGovernanceCaches,
  marketplaceRealtimeHub,
} from './cacheAndEvents';

export class CentralMarketplaceService {
  /**
   * Executive analytics funnel, GMV, commission earned, pending queues, and ad revenue.
   */
  async getDashboardOverview() {
    await marketplaceFulfilmentService.releaseMaturedPayoutHolds();

    const centralDb = getCentralDatabase();
    const [allSellers, products, orders, payments, returns, disputes, payouts, campaigns] =
      await Promise.all([
        db.select().from(marketplaceSellers),
        db.select().from(marketplaceProducts),
        db.select().from(marketplaceOrders),
        db.select().from(marketplacePayments),
        db.select().from(marketplaceReturns),
        db.select().from(marketplaceDisputes),
        db.select().from(marketplacePayouts),
        centralDb.select().from(centralSchema.marketplaceSponsoredCampaigns),
      ]);

    const sellers = allSellers.filter(
      (s) => !(s.status === 'SUSPENDED' && s.suspensionReason === 'DELETED_BY_OWNER')
    );

    const paidOrders = orders.filter((o) => !['PLACED', 'CANCELLED'].includes(o.status));
    const gmvMinor = paidOrders.reduce((sum, o) => sum + o.totalMinor, 0);
    const commissionEarnedMinor = paidOrders.reduce((sum, o) => sum + o.commissionMinor, 0);
    const adRevenueMinor = campaigns.reduce((sum, c) => sum + c.spentMinor, 0);

    const sellersWithLiveProduct = new Set(
      products.filter((p) => p.status === 'LIVE').map((p) => p.sellerId)
    );
    const sellersWithFirstSale = new Set(paidOrders.map((o) => o.sellerId));

    return {
      funnel: {
        appliedSellers: sellers.length,
        approvedSellers: sellers.filter((s) => s.status === 'APPROVED').length,
        sellersWithLiveProducts: sellersWithLiveProduct.size,
        sellersWithFirstSale: sellersWithFirstSale.size,
      },
      financials: {
        totalOrders: paidOrders.length,
        gmvMinor,
        commissionEarnedMinor,
        adRevenueMinor,
        pendingPayoutHoldMinor: payouts
          .filter((p) => p.status === 'HOLD_RETURN_WINDOW')
          .reduce((sum, p) => sum + p.netPayableMinor, 0),
        eligiblePayoutMinor: payouts
          .filter((p) => p.status === 'ELIGIBLE')
          .reduce((sum, p) => sum + p.netPayableMinor, 0),
        settledPayoutMinor: payouts
          .filter((p) => p.status === 'SETTLED')
          .reduce((sum, p) => sum + p.netPayableMinor, 0),
      },
      queues: {
        sellersPendingReview: sellers.filter((s) =>
          ['UNDER_REVIEW', 'KYC_PENDING'].includes(s.status)
        ).length,
        productsPendingModeration: products.filter((p) => p.status === 'PENDING_REVIEW').length,
        paymentsAwaitingVerification: payments.filter((p) => p.status === 'UNDER_REVIEW').length,
        openReturns: returns.filter((r) => !['REJECTED', 'REFUNDED', 'CLOSED'].includes(r.status)).length,
        openDisputes: disputes.filter((d) => ['OPEN', 'UNDER_REVIEW'].includes(d.status)).length,
        eligiblePayoutsCount: payouts.filter((p) => p.status === 'ELIGIBLE').length,
      },
    };
  }

  async listPaymentsForVerification(statusFilter?: string) {
    const rows = await db
      .select({
        payment: marketplacePayments,
        gymName: gyms.name,
      })
      .from(marketplacePayments)
      .leftJoin(gyms, eq(marketplacePayments.gymId, gyms.id))
      .orderBy(desc(marketplacePayments.createdAt));

    const filtered = statusFilter ? rows.filter((r) => r.payment.status === statusFilter) : rows;
    return filtered.map((r) => ({
      ...r.payment,
      gymName: r.gymName,
    }));
  }

  async listReturnsAndDisputes() {
    const returns = await db
      .select({
        ret: marketplaceReturns,
        orderNumber: marketplaceOrders.orderNumber,
        sellerId: marketplaceOrders.sellerId,
      })
      .from(marketplaceReturns)
      .innerJoin(marketplaceOrders, eq(marketplaceReturns.orderId, marketplaceOrders.id))
      .orderBy(desc(marketplaceReturns.createdAt));

    const disputes = await db
      .select({
        dispute: marketplaceDisputes,
        orderNumber: marketplaceOrders.orderNumber,
      })
      .from(marketplaceDisputes)
      .innerJoin(marketplaceOrders, eq(marketplaceDisputes.orderId, marketplaceOrders.id))
      .orderBy(desc(marketplaceDisputes.createdAt));

    return { returns, disputes };
  }

  async resolveDispute(params: {
    disputeId: string;
    adminId: string;
    status: 'UNDER_REVIEW' | 'RESOLVED_BUYER' | 'RESOLVED_SELLER' | 'CLOSED';
    notes: string;
  }) {
    const [updated] = await db
      .update(marketplaceDisputes)
      .set({
        status: params.status,
        resolutionNotes: params.notes.trim(),
        assignedAdminId: params.adminId,
        updatedAt: new Date(),
      })
      .where(eq(marketplaceDisputes.id, params.disputeId))
      .returning();
    if (!updated) throw AppError.notFound('Dispute not found.');
    return updated;
  }

  async listPayoutsForAdmin(statusFilter?: string) {
    await marketplaceFulfilmentService.releaseMaturedPayoutHolds();

    const rows = await db
      .select({
        payout: marketplacePayouts,
        sellerName: marketplaceSellers.displayName,
        sellerBusinessName: marketplaceSellers.businessName,
        orderNumber: marketplaceOrders.orderNumber,
      })
      .from(marketplacePayouts)
      .innerJoin(marketplaceSellers, eq(marketplacePayouts.sellerId, marketplaceSellers.id))
      .leftJoin(marketplaceOrders, eq(marketplacePayouts.orderId, marketplaceOrders.id))
      .orderBy(desc(marketplacePayouts.createdAt));

    const filtered = statusFilter ? rows.filter((r) => r.payout.status === statusFilter) : rows;
    const enriched = [];
    for (const r of filtered) {
      const dest = await marketplaceSellerService.getDecryptedPayoutDestination(r.payout.sellerId);
      enriched.push({
        ...r.payout,
        sellerName: r.sellerName,
        sellerBusinessName: r.sellerBusinessName,
        orderNumber: r.orderNumber,
        settlementDestination: dest,
      });
    }
    return enriched;
  }

  async getGovernanceConfig() {
    const centralDb = getCentralDatabase();
    const [flags] = await centralDb
      .select()
      .from(centralSchema.marketplaceFeatureFlags)
      .where(eq(centralSchema.marketplaceFeatureFlags.flagKey, 'global'))
      .limit(1);

    const [commissionRule] = await centralDb
      .select()
      .from(centralSchema.marketplaceCommissionRules)
      .where(eq(centralSchema.marketplaceCommissionRules.isActive, true))
      .limit(1);

    const companyAccounts = await centralDb
      .select()
      .from(centralSchema.centralCompanyBankAccounts)
      .orderBy(desc(centralSchema.centralCompanyBankAccounts.isPrimary));

    const adRateCards = await centralDb.select().from(centralSchema.marketplaceAdRateCards);
    const campaigns = await centralDb
      .select()
      .from(centralSchema.marketplaceSponsoredCampaigns)
      .orderBy(desc(centralSchema.marketplaceSponsoredCampaigns.createdAt));

    return {
      featureFlags: flags || null,
      commissionRule: commissionRule || null,
      companyAccounts: companyAccounts.map((a) => ({
        id: a.id,
        label: a.label,
        beneficiaryName: a.beneficiaryName,
        upiVpa: a.upiVpa,
        bankName: a.bankName,
        accountNumberLast4: a.accountNumberLast4,
        ifscCode: a.ifscCode,
        isPrimary: a.isPrimary,
        isActive: a.isActive,
      })),
      adRateCards,
      sponsoredCampaigns: campaigns,
    };
  }

  async updateFeatureFlags(
    adminId: string,
    patch: Partial<{
      phaseP1Enabled: boolean;
      phaseP2Enabled: boolean;
      phaseP3Enabled: boolean;
      allowExternalSuppliers: boolean;
      allowSponsoredAds: boolean;
      allowPlatformCourier: boolean;
      perGymOverridesJson: Record<string, any>;
    }>
  ) {
    const centralDb = getCentralDatabase();
    const [updated] = await centralDb
      .update(centralSchema.marketplaceFeatureFlags)
      .set({
        ...patch,
        updatedByAdminId: adminId,
        updatedAt: new Date(),
      })
      .where(eq(centralSchema.marketplaceFeatureFlags.flagKey, 'global'))
      .returning();
    invalidateMarketplaceGovernanceCaches();
    marketplaceRealtimeHub.publish({
      type: 'flags.updated',
      meta: { updatedFields: Object.keys(patch) },
    });
    return updated;
  }

  async updateCommissionRule(patch: {
    defaultCommissionBps?: number;
    holdDays?: number;
    enforceTcs?: boolean;
    gstTcsBps?: number;
  }) {
    if (
      patch.defaultCommissionBps !== undefined &&
      (patch.defaultCommissionBps < 0 || patch.defaultCommissionBps > 5000)
    ) {
      throw AppError.validation('Commission rate must be between 0 and 5000 bps (50%).');
    }
    if (patch.holdDays !== undefined && (patch.holdDays < 0 || patch.holdDays > 30)) {
      throw AppError.validation('Hold days must be between 0 and 30 days.');
    }

    const centralDb = getCentralDatabase();
    const [existing] = await centralDb
      .select()
      .from(centralSchema.marketplaceCommissionRules)
      .where(eq(centralSchema.marketplaceCommissionRules.isActive, true))
      .limit(1);

    if (!existing) {
      const [created] = await centralDb
        .insert(centralSchema.marketplaceCommissionRules)
        .values({
          ruleName: 'Platform Marketplace Rule',
          defaultCommissionBps: patch.defaultCommissionBps ?? 1000,
          holdDays: patch.holdDays ?? 7,
          enforceTcs: patch.enforceTcs ?? false,
          gstTcsBps: patch.gstTcsBps ?? 100,
          isActive: true,
        })
        .returning();
      return created;
    }

    const [updated] = await centralDb
      .update(centralSchema.marketplaceCommissionRules)
      .set({ ...patch, updatedAt: new Date() })
      .where(eq(centralSchema.marketplaceCommissionRules.id, existing.id))
      .returning();
    invalidateMarketplaceGovernanceCaches();
    marketplaceRealtimeHub.publish({
      type: 'flags.updated',
      meta: { updatedFields: Object.keys(patch) },
    });
    return updated;
  }

  async upsertCompanyBankAccount(input: {
    id?: string;
    label: string;
    beneficiaryName: string;
    upiVpa: string;
    bankName?: string;
    accountNumber?: string;
    ifscCode?: string;
    isPrimary?: boolean;
  }) {
    const vpa = input.upiVpa.trim();
    if (!UPI_VPA_RE.test(vpa)) {
      throw AppError.validation('Invalid Company UPI VPA format.');
    }
    const centralDb = getCentralDatabase();

    if (input.isPrimary) {
      await centralDb
        .update(centralSchema.centralCompanyBankAccounts)
        .set({ isPrimary: false, updatedAt: new Date() });
    }

    if (input.id) {
      const [updated] = await centralDb
        .update(centralSchema.centralCompanyBankAccounts)
        .set({
          label: input.label.trim(),
          beneficiaryName: input.beneficiaryName.trim(),
          upiVpa: vpa,
          bankName: input.bankName?.trim() || null,
          accountNumberEnc: input.accountNumber ? encryptField(input.accountNumber.trim()) : undefined,
          accountNumberLast4: input.accountNumber ? last4(input.accountNumber.trim()) : undefined,
          ifscCode: input.ifscCode?.trim().toUpperCase() || null,
          isPrimary: input.isPrimary ?? true,
          updatedAt: new Date(),
        })
        .where(eq(centralSchema.centralCompanyBankAccounts.id, input.id))
        .returning();
      return updated;
    }

    const [created] = await centralDb
      .insert(centralSchema.centralCompanyBankAccounts)
      .values({
        label: input.label.trim(),
        beneficiaryName: input.beneficiaryName.trim(),
        upiVpa: vpa,
        bankName: input.bankName?.trim() || null,
        accountNumberEnc: input.accountNumber ? encryptField(input.accountNumber.trim()) : null,
        accountNumberLast4: input.accountNumber ? last4(input.accountNumber.trim()) : null,
        ifscCode: input.ifscCode?.trim().toUpperCase() || null,
        isPrimary: input.isPrimary ?? true,
        isActive: true,
      })
      .returning();
    return created;
  }

  async updateAdRateCard(id: string, unitPriceMinor: number, minBudgetMinor: number) {
    const centralDb = getCentralDatabase();
    const [updated] = await centralDb
      .update(centralSchema.marketplaceAdRateCards)
      .set({ unitPriceMinor, minBudgetMinor, updatedAt: new Date() })
      .where(eq(centralSchema.marketplaceAdRateCards.id, id))
      .returning();
    if (!updated) throw AppError.notFound('Ad rate card not found.');
    return updated;
  }

  // =========================================================================
  // Central Shop & Product Studio (Team Upload, Inventory & Sales Analytics)
  // =========================================================================

  async getOrCreatePlatformOfficialSeller(adminId: string) {
    const [existing] = await db
      .select()
      .from(marketplaceSellers)
      .where(eq(marketplaceSellers.sellerType, 'PLATFORM_OFFICIAL'))
      .limit(1);

    if (existing) {
      if (existing.status !== 'APPROVED') {
        const [reactivated] = await db
          .update(marketplaceSellers)
          .set({ status: 'APPROVED', verifiedBadge: true, updatedAt: new Date() })
          .where(eq(marketplaceSellers.id, existing.id))
          .returning();
        return reactivated!;
      }
      return existing;
    }

    const [created] = await db
      .insert(marketplaceSellers)
      .values({
        sellerType: 'PLATFORM_OFFICIAL',
        gymId: null,
        ownerUserId: null,
        businessName: 'GymDeck Official Platform Store',
        displayName: 'GymDeck Official',
        status: 'APPROVED',
        verifiedBadge: true,
        approvedAt: new Date(),
        approvedByAdminId: adminId,
        categoriesJson: [...PRODUCT_CATEGORIES],
        storeDescription: 'Official GymDeck curated nutrition, apparel, and training gear.',
        country: 'India',
        fulfilmentPrefsJson: { supportsPlatformCourier: true, supportsGymPickup: true },
      })
      .returning();

    return created!;
  }

  async initCentralProductImageUpload(
    adminId: string,
    params: {
      originalName: string;
      mimeType: string;
      fileSizeBytes: number;
      idempotencyKey?: string;
    }
  ) {
    const officialSeller = await this.getOrCreatePlatformOfficialSeller(adminId);
    return marketplaceMediaService.initUpload({
      sellerId: officialSeller.id,
      category: 'PRODUCT_IMAGE',
      originalName: params.originalName,
      mimeType: params.mimeType,
      fileSizeBytes: params.fileSizeBytes,
      idempotencyKey: params.idempotencyKey,
    });
  }

  async uploadCentralProductImageBinary(adminId: string, assetId: string, buffer: Buffer) {
    const officialSeller = await this.getOrCreatePlatformOfficialSeller(adminId);
    return marketplaceMediaService.uploadBinary({
      sellerId: officialSeller.id,
      assetId,
      buffer,
    });
  }

  async getShopAdminAnalytics(filters?: {
    search?: string;
    category?: string;
    status?: string;
    sellerId?: string;
    sortBy?: 'unitsSold' | 'revenue' | 'stock' | 'price' | 'rating' | 'updatedAt' | 'title';
    sortOrder?: 'asc' | 'desc';
  }) {
    await marketplaceFulfilmentService.releaseMaturedPayoutHolds();

    const [allSellers, products, variants, orders, orderItems, payouts, allGyms] = await Promise.all([
      db.select().from(marketplaceSellers),
      db.select().from(marketplaceProducts),
      db.select().from(marketplaceProductVariants),
      db.select().from(marketplaceOrders),
      db.select().from(marketplaceOrderItems),
      db.select().from(marketplacePayouts),
      db.select({ id: gyms.id, name: gyms.name, code: gyms.code }).from(gyms),
    ]);

    const sellers = allSellers.filter(
      (s) => !(s.status === 'SUSPENDED' && s.suspensionReason === 'DELETED_BY_OWNER')
    );
    const sellerMap = new Map(sellers.map((s) => [s.id, s]));
    const gymMap = new Map(allGyms.map((g) => [g.id, g]));

    const validOrders = orders.filter((o) => !['CANCELLED', 'REFUNDED'].includes(o.status));
    const validOrderMap = new Map(validOrders.map((o) => [o.id, o]));

    const productSales = new Map<
      string,
      { unitsSold: number; grossRevenueMinor: number; orderIds: Set<string> }
    >();
    const sellerUnitsSold = new Map<string, number>();

    for (const item of orderItems) {
      const ord = validOrderMap.get(item.orderId);
      if (!ord) continue;

      const ps = productSales.get(item.productId) || {
        unitsSold: 0,
        grossRevenueMinor: 0,
        orderIds: new Set<string>(),
      };
      ps.unitsSold += item.qty;
      ps.grossRevenueMinor += item.lineTotalMinor;
      ps.orderIds.add(ord.id);
      productSales.set(item.productId, ps);

      sellerUnitsSold.set(ord.sellerId, (sellerUnitsSold.get(ord.sellerId) || 0) + item.qty);
    }

    const variantsByProduct = new Map<string, typeof variants>();
    for (const v of variants) {
      const list = variantsByProduct.get(v.productId) || [];
      list.push(v);
      variantsByProduct.set(v.productId, list);
    }

    const lowStockThreshold = 10;
    const enrichedProducts = products.map((p) => {
      const pVariants = (variantsByProduct.get(p.id) || []).map((v) => ({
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
      }));

      const activeVariants = pVariants.filter((v) => v.isActive);
      const totalStockQty = activeVariants.reduce((sum, v) => sum + v.stockQty, 0);
      const totalAvailableQty = activeVariants.reduce((sum, v) => sum + v.availableQty, 0);
      const lowStockCount = activeVariants.filter(
        (v) => v.availableQty > 0 && v.availableQty <= lowStockThreshold
      ).length;

      const prices = activeVariants.map((v) => v.priceMinor);
      const mrps = activeVariants.map((v) => v.mrpMinor);
      const minPriceMinor = prices.length ? Math.min(...prices) : 0;
      const minMrpMinor = mrps.length ? Math.min(...mrps) : 0;
      const maxDiscountPct = activeVariants.reduce((maxD, v) => {
        if (v.mrpMinor <= v.priceMinor || v.mrpMinor <= 0) return maxD;
        return Math.max(maxD, Math.round(((v.mrpMinor - v.priceMinor) / v.mrpMinor) * 100));
      }, 0);

      const sales = productSales.get(p.id);
      const seller = sellerMap.get(p.sellerId);
      const gym = p.gymId ? gymMap.get(p.gymId) : null;

      return {
        id: p.id,
        sellerId: p.sellerId,
        sellerName: seller?.displayName ?? 'Unknown Seller',
        sellerBusinessName: seller?.businessName ?? 'Unknown',
        sellerType: seller?.sellerType ?? 'GYM_OWNER',
        sellerVerifiedBadge: seller?.verifiedBadge ?? false,
        gymId: p.gymId,
        gymName: gym?.name ?? null,
        title: p.title,
        slug: p.slug,
        brand: p.brand,
        category: p.category as ProductCategory,
        description: p.description,
        ingredients: p.ingredients,
        fssaiLicense: p.fssaiLicense,
        imagesJson: p.imagesJson,
        status: p.status as ProductStatus,
        supportsGymPickup: p.supportsGymPickup,
        supportsSelfDelivery: p.supportsSelfDelivery,
        supportsPlatformCourier: p.supportsPlatformCourier,
        avgRating: Number((p.avgRatingMilli / 1000).toFixed(2)),
        reviewCount: p.reviewCount,
        variants: pVariants,
        totalStockQty,
        totalAvailableQty,
        lowStockCount,
        isLowStock: totalAvailableQty > 0 && totalAvailableQty <= lowStockThreshold,
        unitsSold: sales?.unitsSold ?? 0,
        ordersCount: sales?.orderIds.size ?? 0,
        grossRevenueMinor: sales?.grossRevenueMinor ?? 0,
        minPriceMinor,
        minMrpMinor,
        maxDiscountPct,
        createdAt: p.createdAt,
        updatedAt: p.updatedAt,
      };
    });

    const sellerEarnings = sellers
      .map((s) => {
        const sProducts = enrichedProducts.filter((p) => p.sellerId === s.id);
        const sOrders = validOrders.filter((o) => o.sellerId === s.id);
        const sPayouts = payouts.filter((p) => p.sellerId === s.id);

        const grossSalesMinor = sOrders.reduce((sum, o) => sum + o.totalMinor, 0);
        const commissionDeductedMinor = sOrders.reduce((sum, o) => sum + o.commissionMinor, 0);
        const netEarningsMinor = sOrders.reduce((sum, o) => sum + o.netSellerPayableMinor, 0);

        return {
          sellerId: s.id,
          displayName: s.displayName,
          businessName: s.businessName,
          sellerType: s.sellerType,
          status: s.status,
          verifiedBadge: s.verifiedBadge,
          productCount: sProducts.length,
          liveProductCount: sProducts.filter((p) => p.status === 'LIVE').length,
          ordersCount: sOrders.length,
          unitsSold: sellerUnitsSold.get(s.id) ?? 0,
          grossSalesMinor,
          commissionDeductedMinor,
          netEarningsMinor,
          holdMinor: sPayouts
            .filter((p) => p.status === 'HOLD_RETURN_WINDOW')
            .reduce((sum, p) => sum + p.netPayableMinor, 0),
          eligibleMinor: sPayouts
            .filter((p) => p.status === 'ELIGIBLE')
            .reduce((sum, p) => sum + p.netPayableMinor, 0),
          settledMinor: sPayouts
            .filter((p) => p.status === 'SETTLED')
            .reduce((sum, p) => sum + p.netPayableMinor, 0),
        };
      })
      .sort((a, b) => b.grossSalesMinor - a.grossSalesMinor || b.unitsSold - a.unitsSold);

    const totalUnitsSold = enrichedProducts.reduce((sum, p) => sum + p.unitsSold, 0);
    const grossShopRevenueMinor = validOrders.reduce((sum, o) => sum + o.totalMinor, 0);
    const totalCommissionMinor = validOrders.reduce((sum, o) => sum + o.commissionMinor, 0);
    const totalSellerNetEarningsMinor = validOrders.reduce(
      (sum, o) => sum + o.netSellerPayableMinor,
      0
    );

    const topSellingProducts = [...enrichedProducts]
      .sort((a, b) => b.unitsSold - a.unitsSold || b.grossRevenueMinor - a.grossRevenueMinor)
      .slice(0, 8)
      .map((p) => ({
        id: p.id,
        title: p.title,
        brand: p.brand,
        category: p.category,
        sellerName: p.sellerName,
        status: p.status,
        imageUrl: p.imagesJson[0] ?? null,
        unitsSold: p.unitsSold,
        ordersCount: p.ordersCount,
        grossRevenueMinor: p.grossRevenueMinor,
        totalAvailableQty: p.totalAvailableQty,
        minPriceMinor: p.minPriceMinor,
      }));

    let filteredProducts = [...enrichedProducts];
    if (filters?.category && filters.category !== 'ALL') {
      filteredProducts = filteredProducts.filter((p) => p.category === filters.category);
    }
    if (filters?.status && filters.status !== 'ALL') {
      if (filters.status === 'LOW_STOCK') {
        filteredProducts = filteredProducts.filter((p) => p.isLowStock || p.lowStockCount > 0);
      } else {
        filteredProducts = filteredProducts.filter((p) => p.status === filters.status);
      }
    }
    if (filters?.sellerId && filters.sellerId !== 'ALL') {
      filteredProducts = filteredProducts.filter((p) => p.sellerId === filters.sellerId);
    }
    if (filters?.search?.trim()) {
      const q = filters.search.trim().toLowerCase();
      filteredProducts = filteredProducts.filter(
        (p) =>
          p.title.toLowerCase().includes(q) ||
          p.brand.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          p.sellerName.toLowerCase().includes(q) ||
          p.variants.some(
            (v) =>
              v.sku.toLowerCase().includes(q) ||
              (v.flavour && v.flavour.toLowerCase().includes(q)) ||
              (v.sizeLabel && v.sizeLabel.toLowerCase().includes(q))
          )
      );
    }

    const sortBy = filters?.sortBy ?? 'unitsSold';
    const sortDir = filters?.sortOrder === 'asc' ? 1 : -1;

    filteredProducts.sort((a, b) => {
      switch (sortBy) {
        case 'unitsSold':
          return (a.unitsSold - b.unitsSold || a.grossRevenueMinor - b.grossRevenueMinor) * sortDir;
        case 'revenue':
          return (a.grossRevenueMinor - b.grossRevenueMinor) * sortDir;
        case 'stock':
          return (a.totalAvailableQty - b.totalAvailableQty) * sortDir;
        case 'price':
          return (a.minPriceMinor - b.minPriceMinor) * sortDir;
        case 'rating':
          return (a.avgRating - b.avgRating) * sortDir;
        case 'title':
          return a.title.localeCompare(b.title) * sortDir;
        case 'updatedAt':
        default:
          return (new Date(a.updatedAt).getTime() - new Date(b.updatedAt).getTime()) * sortDir;
      }
    });

    return {
      summary: {
        totalProducts: enrichedProducts.length,
        liveProducts: enrichedProducts.filter((p) => p.status === 'LIVE').length,
        outOfStockProducts: enrichedProducts.filter(
          (p) => p.status === 'OUT_OF_STOCK' || p.totalAvailableQty === 0
        ).length,
        lowStockProducts: enrichedProducts.filter((p) => p.isLowStock || p.lowStockCount > 0).length,
        totalUnitsSold,
        totalOrders: validOrders.length,
        grossShopRevenueMinor,
        totalCommissionMinor,
        totalSellerNetEarningsMinor,
      },
      topSellingProducts,
      sellerEarnings,
      products: filteredProducts,
      sellers: sellers.map((s) => ({
        id: s.id,
        displayName: s.displayName,
        businessName: s.businessName,
        sellerType: s.sellerType,
        status: s.status,
        verifiedBadge: s.verifiedBadge,
      })),
      gyms: allGyms,
    };
  }

  async createCentralShopProduct(
    adminId: string,
    input: {
      sellerId?: string;
      gymId?: string | null;
      title: string;
      brand: string;
      category: ProductCategory;
      description: string;
      ingredients?: string | null;
      fssaiLicense?: string | null;
      imagesJson?: string[];
      supportsGymPickup?: boolean;
      supportsSelfDelivery?: boolean;
      supportsPlatformCourier?: boolean;
      publishImmediately?: boolean;
      variants: Array<{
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
      }>;
    }
  ) {
    if (!PRODUCT_CATEGORIES.includes(input.category)) {
      throw AppError.validation(`Unsupported category '${input.category}'.`);
    }
    if (!input.variants || input.variants.length === 0) {
      throw AppError.validation('At least one product variant with SKU, price, and stock is required.');
    }

    let sellerId = input.sellerId;
    if (sellerId) {
      const [found] = await db
        .select()
        .from(marketplaceSellers)
        .where(eq(marketplaceSellers.id, sellerId))
        .limit(1);
      if (!found) throw AppError.notFound('Selected seller was not found.');
    } else {
      const official = await this.getOrCreatePlatformOfficialSeller(adminId);
      sellerId = official.id;
    }

    const compliance = scanProductCompliance({
      title: input.title,
      description: input.description,
      category: input.category,
      ingredients: input.ingredients,
      fssaiLicense: input.fssaiLicense,
      variants: input.variants,
    });
    if (compliance.hardBlocked) {
      throw AppError.validation(compliance.reasons.join(' '), { flags: compliance.flags });
    }

    const totalStock = input.variants.reduce((sum, v) => sum + Math.max(0, v.stockQty), 0);
    const initialStatus: ProductStatus =
      input.publishImmediately === false ? 'DRAFT' : totalStock > 0 ? 'LIVE' : 'OUT_OF_STOCK';

    const created = await db.transaction(async (tx) => {
      const [product] = await tx
        .insert(marketplaceProducts)
        .values({
          sellerId: sellerId!,
          gymId: input.gymId ?? null,
          title: input.title.trim(),
          slug: slugifyTitle(input.title),
          brand: input.brand.trim(),
          category: input.category,
          description: input.description.trim(),
          ingredients: input.ingredients?.trim() || null,
          fssaiLicense: input.fssaiLicense?.trim() || null,
          nutritionInfoJson: {},
          imagesJson: (input.imagesJson || []).filter((u) => u.trim().length > 0),
          status: initialStatus,
          moderatedByAdminId: initialStatus === 'LIVE' ? adminId : null,
          moderatedAt: initialStatus === 'LIVE' ? new Date() : null,
          supportsGymPickup: input.supportsGymPickup ?? true,
          supportsSelfDelivery: input.supportsSelfDelivery ?? true,
          supportsPlatformCourier: input.supportsPlatformCourier ?? true,
        })
        .returning();

      for (const v of input.variants) {
        if (!Number.isInteger(v.priceMinor) || v.priceMinor <= 0) {
          throw AppError.validation(`Variant ${v.sku}: priceMinor must be positive.`);
        }
        if (!Number.isInteger(v.mrpMinor) || v.mrpMinor < v.priceMinor) {
          throw AppError.validation(`Variant ${v.sku}: mrpMinor must be >= priceMinor.`);
        }
        if (!Number.isInteger(v.stockQty) || v.stockQty < 0) {
          throw AppError.validation(`Variant ${v.sku}: stockQty cannot be negative.`);
        }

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

      return product!;
    });

    invalidateMarketplaceCatalogCaches();
    marketplaceRealtimeHub.publish({
      type: 'product.created',
      gymId: created.gymId,
      sellerId: created.sellerId,
      productId: created.id,
      status: initialStatus,
      meta: { title: created.title },
    });

    return created;
  }

  async updateCentralShopProduct(
    adminId: string,
    productId: string,
    input: Partial<{
      title: string;
      brand: string;
      category: ProductCategory;
      description: string;
      ingredients: string | null;
      fssaiLicense: string | null;
      gymId: string | null;
      imagesJson: string[];
      supportsGymPickup: boolean;
      supportsSelfDelivery: boolean;
      supportsPlatformCourier: boolean;
      status: ProductStatus;
      variants: Array<{
        id?: string;
        sku: string;
        flavour?: string | null;
        sizeLabel?: string | null;
        mrpMinor: number;
        priceMinor: number;
        gstRateBps?: number;
        stockQty: number;
        batchNumber?: string | null;
        expiryDate?: string | null;
      }>;
    }>
  ) {
    const [existing] = await db
      .select()
      .from(marketplaceProducts)
      .where(eq(marketplaceProducts.id, productId))
      .limit(1);
    if (!existing) throw AppError.notFound('Product not found.');

    if (input.category && !PRODUCT_CATEGORIES.includes(input.category)) {
      throw AppError.validation(`Unsupported category '${input.category}'.`);
    }

    const updated = await db.transaction(async (tx) => {
      const [row] = await tx
        .update(marketplaceProducts)
        .set({
          title: input.title !== undefined ? input.title.trim() : existing.title,
          brand: input.brand !== undefined ? input.brand.trim() : existing.brand,
          category: input.category ?? existing.category,
          description: input.description !== undefined ? input.description.trim() : existing.description,
          ingredients:
            input.ingredients !== undefined ? input.ingredients?.trim() || null : existing.ingredients,
          fssaiLicense:
            input.fssaiLicense !== undefined
              ? input.fssaiLicense?.trim() || null
              : existing.fssaiLicense,
          gymId: input.gymId !== undefined ? input.gymId : existing.gymId,
          imagesJson:
            input.imagesJson !== undefined
              ? input.imagesJson.filter((u) => u.trim().length > 0)
              : existing.imagesJson,
          supportsGymPickup:
            input.supportsGymPickup !== undefined
              ? input.supportsGymPickup
              : existing.supportsGymPickup,
          supportsSelfDelivery:
            input.supportsSelfDelivery !== undefined
              ? input.supportsSelfDelivery
              : existing.supportsSelfDelivery,
          supportsPlatformCourier:
            input.supportsPlatformCourier !== undefined
              ? input.supportsPlatformCourier
              : existing.supportsPlatformCourier,
          status: input.status ?? existing.status,
          moderatedByAdminId: adminId,
          moderatedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(marketplaceProducts.id, productId))
        .returning();

      if (input.variants && input.variants.length > 0) {
        const currentVariants = await tx
          .select()
          .from(marketplaceProductVariants)
          .where(eq(marketplaceProductVariants.productId, productId));
        const currentById = new Map(currentVariants.map((v) => [v.id, v]));

        for (const v of input.variants) {
          if (!Number.isInteger(v.priceMinor) || v.priceMinor <= 0) {
            throw AppError.validation(`Variant ${v.sku}: priceMinor must be positive.`);
          }
          if (!Number.isInteger(v.mrpMinor) || v.mrpMinor < v.priceMinor) {
            throw AppError.validation(`Variant ${v.sku}: mrpMinor must be >= priceMinor.`);
          }
          if (!Number.isInteger(v.stockQty) || v.stockQty < 0) {
            throw AppError.validation(`Variant ${v.sku}: stockQty cannot be negative.`);
          }

          if (v.id && currentById.has(v.id)) {
            await tx
              .update(marketplaceProductVariants)
              .set({
                sku: v.sku.trim(),
                flavour: v.flavour?.trim() || null,
                sizeLabel: v.sizeLabel?.trim() || null,
                mrpMinor: v.mrpMinor,
                priceMinor: v.priceMinor,
                gstRateBps: v.gstRateBps ?? 1800,
                stockQty: v.stockQty,
                batchNumber: v.batchNumber?.trim() || null,
                expiryDate: v.expiryDate || null,
                updatedAt: new Date(),
              })
              .where(eq(marketplaceProductVariants.id, v.id));
          } else {
            await tx.insert(marketplaceProductVariants).values({
              productId,
              sku: v.sku.trim(),
              flavour: v.flavour?.trim() || null,
              sizeLabel: v.sizeLabel?.trim() || null,
              mrpMinor: v.mrpMinor,
              priceMinor: v.priceMinor,
              gstRateBps: v.gstRateBps ?? 1800,
              stockQty: v.stockQty,
              reservedQty: 0,
              batchNumber: v.batchNumber?.trim() || null,
              expiryDate: v.expiryDate || null,
            });
          }
        }
      }

      return row!;
    });

    invalidateMarketplaceCatalogCaches();
    marketplaceRealtimeHub.publish({
      type: 'product.moderated',
      gymId: updated.gymId,
      sellerId: updated.sellerId,
      productId: updated.id,
      status: updated.status,
      meta: { title: updated.title },
    });

    return updated;
  }

  async adjustCentralVariantStock(
    variantId: string,
    params: { stockQty?: number; delta?: number }
  ) {
    const [variant] = await db
      .select()
      .from(marketplaceProductVariants)
      .where(eq(marketplaceProductVariants.id, variantId))
      .limit(1);
    if (!variant) throw AppError.notFound('Variant not found.');

    const nextStock =
      params.stockQty !== undefined
        ? Math.max(0, Math.floor(params.stockQty))
        : Math.max(0, variant.stockQty + Math.floor(params.delta ?? 0));

    const [updatedVariant] = await db
      .update(marketplaceProductVariants)
      .set({ stockQty: nextStock, updatedAt: new Date() })
      .where(eq(marketplaceProductVariants.id, variantId))
      .returning();

    const siblingVariants = await db
      .select()
      .from(marketplaceProductVariants)
      .where(eq(marketplaceProductVariants.productId, variant.productId));

    const totalAvail = siblingVariants.reduce(
      (sum, v) => sum + Math.max(0, v.stockQty - v.reservedQty),
      0
    );

    const [parent] = await db
      .select()
      .from(marketplaceProducts)
      .where(eq(marketplaceProducts.id, variant.productId))
      .limit(1);

    if (parent && (parent.status === 'LIVE' || parent.status === 'OUT_OF_STOCK')) {
      const nextStatus: ProductStatus = totalAvail > 0 ? 'LIVE' : 'OUT_OF_STOCK';
      if (nextStatus !== parent.status) {
        await db
          .update(marketplaceProducts)
          .set({ status: nextStatus, updatedAt: new Date() })
          .where(eq(marketplaceProducts.id, parent.id));
      }
    }

    invalidateMarketplaceCatalogCaches();
    if (parent) {
      marketplaceRealtimeHub.publish({
        type: 'product.stock_updated',
        gymId: parent.gymId,
        sellerId: parent.sellerId,
        productId: parent.id,
        meta: { variantId, stockQty: nextStock },
      });
    }

    return updatedVariant!;
  }

  async deleteOrTakeDownCentralProduct(adminId: string, productId: string) {
    const [existing] = await db
      .select()
      .from(marketplaceProducts)
      .where(eq(marketplaceProducts.id, productId))
      .limit(1);
    if (!existing) throw AppError.notFound('Product not found.');

    const [orderedItem] = await db
      .select({ id: marketplaceOrderItems.id })
      .from(marketplaceOrderItems)
      .where(eq(marketplaceOrderItems.productId, productId))
      .limit(1);

    if (orderedItem) {
      const [takenDown] = await db
        .update(marketplaceProducts)
        .set({
          status: 'TAKEN_DOWN',
          moderationReason: 'Removed from storefront by GymDeck Central team.',
          moderatedByAdminId: adminId,
          moderatedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(marketplaceProducts.id, productId))
        .returning();
      invalidateMarketplaceCatalogCaches();
      return { action: 'TAKEN_DOWN' as const, product: takenDown };
    }

    await db.delete(marketplaceProducts).where(eq(marketplaceProducts.id, productId));
    invalidateMarketplaceCatalogCaches();
    return { action: 'DELETED' as const, productId };
  }
}

export const centralMarketplaceService = new CentralMarketplaceService();
