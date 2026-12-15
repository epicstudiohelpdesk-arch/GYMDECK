/**
 * GymDeck Central — Marketplace Governance, Payment Verification & Payout Settlement Routes (`/v1/central/marketplace`)
 */

import express, { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { validateBody } from '../../../../shared/validation/validateRequest';
import { centralAdminApiRateLimiter } from '../../../../shared/central-security';
import {
  requireCentralAuth,
  requireCentralMfa,
  requireCentralPermission,
} from '../../middleware/centralAuthMiddleware';
import {
  centralMarketplaceService,
  marketplaceCatalogService,
  marketplaceFulfilmentService,
  marketplaceMediaService,
  marketplaceOrderService,
  marketplaceSellerService,
  PRODUCT_CATEGORIES,
  PRODUCT_STATUSES,
} from '../../../../services/marketplace';
import { recordCentralAuditLog } from '../../../../services/central';

const router: Router = Router();

router.use((_req, res, next) => {
  res.setHeader('Cache-Control', 'no-store');
  next();
});
router.use(centralAdminApiRateLimiter);
router.use(requireCentralAuth);
router.use(requireCentralMfa);

// 1. Overview & Analytics Funnel
router.get(
  '/overview',
  requireCentralPermission('central.marketplace.read'),
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const overview = await centralMarketplaceService.getDashboardOverview();
      res.status(200).json({ success: true, data: overview });
    } catch (err) {
      next(err);
    }
  }
);

// 2. Seller Review Queue & Status Transitions
router.get(
  '/kyc/:kycId/signed-url',
  requireCentralPermission('central.marketplace.read'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await marketplaceMediaService.getSignedKycUrlForAdmin(req.params.kycId!);
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  '/sellers',
  requireCentralPermission('central.marketplace.read'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const sellers = await marketplaceSellerService.listSellersForAdmin(
        typeof req.query.status === 'string' ? req.query.status : undefined
      );
      res.status(200).json({ success: true, data: { sellers } });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/sellers/:sellerId/review',
  requireCentralPermission('central.marketplace.sellers.manage'),
  validateBody(
    z.object({
      action: z.enum(['APPROVE', 'REJECT', 'SUSPEND', 'RESTORE']),
      reason: z.string().max(1000).optional(),
      verifiedBadge: z.boolean().optional(),
      commissionBpsOverride: z.number().int().min(0).max(5000).nullable().optional(),
    })
  ),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const admin = req.centralAdmin!;
      const seller = await marketplaceSellerService.adminReviewSeller({
        sellerId: req.params.sellerId!,
        adminId: admin.adminUserId,
        ...req.body,
      });
      await recordCentralAuditLog({
        actorAdminId: admin.adminUserId,
        actorEmail: admin.email,
        actorRoleKey: admin.roleKey,
        action: `marketplace.seller.${req.body.action.toLowerCase()}`,
        resourceType: 'MARKETPLACE_SELLER',
        resourceId: req.params.sellerId!,
        ipAddress: req.ip ?? null,
        metadata: { reason: req.body.reason },
      });
      res.status(200).json({ success: true, data: { seller } });
    } catch (err) {
      next(err);
    }
  }
);

// 3. Product Moderation Queue
router.get(
  '/products',
  requireCentralPermission('central.marketplace.read'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const products = await marketplaceCatalogService.listProductsForAdmin(
        typeof req.query.status === 'string' ? req.query.status : undefined
      );
      res.status(200).json({ success: true, data: { products } });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/products/:productId/moderate',
  requireCentralPermission('central.marketplace.products.moderate'),
  validateBody(
    z.object({
      action: z.enum(['APPROVE', 'REJECT', 'TAKE_DOWN']),
      reason: z.string().max(1000).optional(),
    })
  ),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const admin = req.centralAdmin!;
      const product = await marketplaceCatalogService.adminModerateProduct({
        productId: req.params.productId!,
        adminId: admin.adminUserId,
        ...req.body,
      });
      await recordCentralAuditLog({
        actorAdminId: admin.adminUserId,
        actorEmail: admin.email,
        actorRoleKey: admin.roleKey,
        action: `marketplace.product.${req.body.action.toLowerCase()}`,
        resourceType: 'MARKETPLACE_PRODUCT',
        resourceId: req.params.productId!,
        ipAddress: req.ip ?? null,
        metadata: { reason: req.body.reason },
      });
      res.status(200).json({ success: true, data: { product } });
    } catch (err) {
      next(err);
    }
  }
);

// 4. Custom Company UPI / Bank Payment Verification Desk
router.get(
  '/payments',
  requireCentralPermission('central.marketplace.read'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const payments = await centralMarketplaceService.listPaymentsForVerification(
        typeof req.query.status === 'string' ? req.query.status : undefined
      );
      res.status(200).json({ success: true, data: { payments } });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/payments/:paymentId/verify',
  requireCentralPermission('central.marketplace.payments.verify'),
  validateBody(
    z.object({
      decision: z.enum(['APPROVE', 'REJECT']),
      reason: z.string().max(1000).optional(),
    })
  ),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const admin = req.centralAdmin!;
      const result = await marketplaceOrderService.adminVerifyCompanyUpiPayment({
        paymentId: req.params.paymentId!,
        adminId: admin.adminUserId,
        decision: req.body.decision,
        reason: req.body.reason,
      });
      await recordCentralAuditLog({
        actorAdminId: admin.adminUserId,
        actorEmail: admin.email,
        actorRoleKey: admin.roleKey,
        action: `marketplace.payment.${req.body.decision.toLowerCase()}`,
        resourceType: 'MARKETPLACE_PAYMENT',
        resourceId: req.params.paymentId!,
        ipAddress: req.ip ?? null,
        metadata: { reason: req.body.reason },
      });
      res.status(200).json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  }
);

// 5. Returns & Disputes Desk
router.get(
  '/returns-disputes',
  requireCentralPermission('central.marketplace.read'),
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await centralMarketplaceService.listReturnsAndDisputes();
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/returns/:returnId/review',
  requireCentralPermission('central.marketplace.disputes.manage'),
  validateBody(
    z.object({
      action: z.enum(['APPROVE', 'REJECT', 'MARK_REFUNDED']),
      notes: z.string().max(1000).optional(),
      refundUtr: z.string().max(64).optional(),
    })
  ),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const admin = req.centralAdmin!;
      const data = await marketplaceFulfilmentService.adminReviewReturn({
        returnId: req.params.returnId!,
        adminId: admin.adminUserId,
        ...req.body,
      });
      await recordCentralAuditLog({
        actorAdminId: admin.adminUserId,
        actorEmail: admin.email,
        actorRoleKey: admin.roleKey,
        action: `marketplace.return.${req.body.action.toLowerCase()}`,
        resourceType: 'MARKETPLACE_RETURN',
        resourceId: req.params.returnId!,
        ipAddress: req.ip ?? null,
      });
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/disputes/:disputeId/resolve',
  requireCentralPermission('central.marketplace.disputes.manage'),
  validateBody(
    z.object({
      status: z.enum(['UNDER_REVIEW', 'RESOLVED_BUYER', 'RESOLVED_SELLER', 'CLOSED']),
      notes: z.string().min(3).max(2000),
    })
  ),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const admin = req.centralAdmin!;
      const dispute = await centralMarketplaceService.resolveDispute({
        disputeId: req.params.disputeId!,
        adminId: admin.adminUserId,
        ...req.body,
      });
      res.status(200).json({ success: true, data: { dispute } });
    } catch (err) {
      next(err);
    }
  }
);

// 6. Payout Settlement Desk (7-day return hold + 10% commission deducted)
router.get(
  '/payouts',
  requireCentralPermission('central.marketplace.read'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const payouts = await centralMarketplaceService.listPayoutsForAdmin(
        typeof req.query.status === 'string' ? req.query.status : undefined
      );
      res.status(200).json({ success: true, data: { payouts } });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/payouts/:payoutId/settle',
  requireCentralPermission('central.marketplace.payouts.settle'),
  validateBody(
    z.object({
      settlementMode: z.enum(['UPI', 'IMPS', 'NEFT']),
      settlementUtr: z.string().min(6).max(64),
    })
  ),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const admin = req.centralAdmin!;
      const data = await marketplaceFulfilmentService.adminSettlePayout({
        payoutId: req.params.payoutId!,
        adminId: admin.adminUserId,
        ...req.body,
      });
      await recordCentralAuditLog({
        actorAdminId: admin.adminUserId,
        actorEmail: admin.email,
        actorRoleKey: admin.roleKey,
        action: 'marketplace.payout.settle',
        resourceType: 'MARKETPLACE_PAYOUT',
        resourceId: req.params.payoutId!,
        ipAddress: req.ip ?? null,
        metadata: { settlementUtr: req.body.settlementUtr, mode: req.body.settlementMode },
      });
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

// 7. Governance Config: Feature Flags, Commission, Company UPI Account, Ad Rate Cards
router.get(
  '/config',
  requireCentralPermission('central.marketplace.read'),
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const config = await centralMarketplaceService.getGovernanceConfig();
      res.status(200).json({ success: true, data: config });
    } catch (err) {
      next(err);
    }
  }
);

router.patch(
  '/config/flags',
  requireCentralPermission('central.marketplace.config.manage'),
  validateBody(
    z.object({
      phaseP1Enabled: z.boolean().optional(),
      phaseP2Enabled: z.boolean().optional(),
      phaseP3Enabled: z.boolean().optional(),
      allowExternalSuppliers: z.boolean().optional(),
      allowSponsoredAds: z.boolean().optional(),
      allowPlatformCourier: z.boolean().optional(),
      perGymOverridesJson: z.record(z.any()).optional(),
    })
  ),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const admin = req.centralAdmin!;
      const flags = await centralMarketplaceService.updateFeatureFlags(
        admin.adminUserId,
        req.body
      );
      await recordCentralAuditLog({
        actorAdminId: admin.adminUserId,
        actorEmail: admin.email,
        actorRoleKey: admin.roleKey,
        action: 'marketplace.flags.update',
        resourceType: 'MARKETPLACE_CONFIG',
        resourceId: 'global',
        ipAddress: req.ip ?? null,
      });
      res.status(200).json({ success: true, data: { flags } });
    } catch (err) {
      next(err);
    }
  }
);

router.patch(
  '/config/commission',
  requireCentralPermission('central.marketplace.config.manage'),
  validateBody(
    z.object({
      defaultCommissionBps: z.number().int().min(0).max(5000).optional(),
      holdDays: z.number().int().min(0).max(30).optional(),
      enforceTcs: z.boolean().optional(),
      gstTcsBps: z.number().int().min(0).max(500).optional(),
    })
  ),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const rule = await centralMarketplaceService.updateCommissionRule(req.body);
      res.status(200).json({ success: true, data: { commissionRule: rule } });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/config/company-accounts',
  requireCentralPermission('central.marketplace.config.manage'),
  validateBody(
    z.object({
      id: z.string().uuid().optional(),
      label: z.string().min(2).max(100),
      beneficiaryName: z.string().min(2).max(255),
      upiVpa: z.string().min(5).max(255),
      bankName: z.string().max(128).optional(),
      accountNumber: z.string().max(32).optional(),
      ifscCode: z.string().max(16).optional(),
      isPrimary: z.boolean().optional(),
    })
  ),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const account = await centralMarketplaceService.upsertCompanyBankAccount(req.body);
      res.status(200).json({ success: true, data: { account } });
    } catch (err) {
      next(err);
    }
  }
);

router.patch(
  '/config/ad-rate-cards/:id',
  requireCentralPermission('central.marketplace.ads.manage'),
  validateBody(
    z.object({
      unitPriceMinor: z.number().int().positive(),
      minBudgetMinor: z.number().int().min(0),
    })
  ),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const rateCard = await centralMarketplaceService.updateAdRateCard(
        req.params.id!,
        req.body.unitPriceMinor,
        req.body.minBudgetMinor
      );
      res.status(200).json({ success: true, data: { rateCard } });
    } catch (err) {
      next(err);
    }
  }
);

// 8. Central Shop & Product Studio (Team Product Upload, Inventory, Top-Sellers & Seller Earnings)
router.get(
  '/shop-admin/analytics',
  requireCentralPermission('central.marketplace.read'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await centralMarketplaceService.getShopAdminAnalytics({
        search: typeof req.query.search === 'string' ? req.query.search : undefined,
        category: typeof req.query.category === 'string' ? req.query.category : undefined,
        status: typeof req.query.status === 'string' ? req.query.status : undefined,
        sellerId: typeof req.query.sellerId === 'string' ? req.query.sellerId : undefined,
        sortBy: typeof req.query.sortBy === 'string' ? (req.query.sortBy as any) : undefined,
        sortOrder:
          req.query.sortOrder === 'asc' || req.query.sortOrder === 'desc'
            ? req.query.sortOrder
            : undefined,
      });
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

const CentralShopVariantSchema = z.object({
  id: z.string().uuid().optional(),
  sku: z.string().min(2).max(80),
  flavour: z.string().max(80).optional().nullable(),
  sizeLabel: z.string().max(80).optional().nullable(),
  mrpMinor: z.number().int().positive(),
  priceMinor: z.number().int().positive(),
  gstRateBps: z.number().int().min(0).max(2800).optional(),
  hsnCode: z.string().max(16).optional().nullable(),
  weightGrams: z.number().int().min(0).optional(),
  stockQty: z.number().int().min(0),
  batchNumber: z.string().max(80).optional().nullable(),
  expiryDate: z.string().max(32).optional().nullable(),
});

router.post(
  '/shop-admin/products',
  requireCentralPermission('central.marketplace.products.moderate'),
  validateBody(
    z.object({
      sellerId: z.string().uuid().optional(),
      gymId: z.string().uuid().nullable().optional(),
      title: z.string().min(2).max(255),
      brand: z.string().min(1).max(120),
      category: z.enum(PRODUCT_CATEGORIES),
      description: z.string().min(5).max(5000),
      ingredients: z.string().max(3000).optional().nullable(),
      fssaiLicense: z.string().max(20).optional().nullable(),
      imagesJson: z.array(z.string()).max(8).optional(),
      supportsGymPickup: z.boolean().optional(),
      supportsSelfDelivery: z.boolean().optional(),
      supportsPlatformCourier: z.boolean().optional(),
      publishImmediately: z.boolean().optional(),
      variants: z.array(CentralShopVariantSchema).min(1).max(20),
    })
  ),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const admin = req.centralAdmin!;
      const product = await centralMarketplaceService.createCentralShopProduct(
        admin.adminUserId,
        req.body
      );
      await recordCentralAuditLog({
        actorAdminId: admin.adminUserId,
        actorEmail: admin.email,
        actorRoleKey: admin.roleKey,
        action: 'marketplace.shop_admin.product.create',
        resourceType: 'MARKETPLACE_PRODUCT',
        resourceId: product.id,
        ipAddress: req.ip ?? null,
        metadata: { title: product.title, status: product.status },
      });
      res.status(201).json({ success: true, data: { product } });
    } catch (err) {
      next(err);
    }
  }
);

router.patch(
  '/shop-admin/products/:productId',
  requireCentralPermission('central.marketplace.products.moderate'),
  validateBody(
    z.object({
      title: z.string().min(2).max(255).optional(),
      brand: z.string().min(1).max(120).optional(),
      category: z.enum(PRODUCT_CATEGORIES).optional(),
      description: z.string().min(5).max(5000).optional(),
      ingredients: z.string().max(3000).optional().nullable(),
      fssaiLicense: z.string().max(20).optional().nullable(),
      gymId: z.string().uuid().nullable().optional(),
      imagesJson: z.array(z.string()).max(8).optional(),
      supportsGymPickup: z.boolean().optional(),
      supportsSelfDelivery: z.boolean().optional(),
      supportsPlatformCourier: z.boolean().optional(),
      status: z.enum(PRODUCT_STATUSES).optional(),
      variants: z.array(CentralShopVariantSchema).max(20).optional(),
    })
  ),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const admin = req.centralAdmin!;
      const product = await centralMarketplaceService.updateCentralShopProduct(
        admin.adminUserId,
        req.params.productId!,
        req.body
      );
      await recordCentralAuditLog({
        actorAdminId: admin.adminUserId,
        actorEmail: admin.email,
        actorRoleKey: admin.roleKey,
        action: 'marketplace.shop_admin.product.update',
        resourceType: 'MARKETPLACE_PRODUCT',
        resourceId: product.id,
        ipAddress: req.ip ?? null,
        metadata: { title: product.title, status: product.status },
      });
      res.status(200).json({ success: true, data: { product } });
    } catch (err) {
      next(err);
    }
  }
);

router.patch(
  '/shop-admin/variants/:variantId/stock',
  requireCentralPermission('central.marketplace.products.moderate'),
  validateBody(
    z.object({
      stockQty: z.number().int().min(0).optional(),
      delta: z.number().int().optional(),
    })
  ),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const variant = await centralMarketplaceService.adjustCentralVariantStock(
        req.params.variantId!,
        req.body
      );
      res.status(200).json({ success: true, data: { variant } });
    } catch (err) {
      next(err);
    }
  }
);

router.delete(
  '/shop-admin/products/:productId',
  requireCentralPermission('central.marketplace.products.moderate'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const admin = req.centralAdmin!;
      const result = await centralMarketplaceService.deleteOrTakeDownCentralProduct(
        admin.adminUserId,
        req.params.productId!
      );
      await recordCentralAuditLog({
        actorAdminId: admin.adminUserId,
        actorEmail: admin.email,
        actorRoleKey: admin.roleKey,
        action: 'marketplace.shop_admin.product.delete',
        resourceType: 'MARKETPLACE_PRODUCT',
        resourceId: req.params.productId!,
        ipAddress: req.ip ?? null,
      });
      res.status(200).json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/shop-admin/media/init',
  requireCentralPermission('central.marketplace.products.moderate'),
  validateBody(
    z.object({
      originalName: z.string().min(1).max(255),
      mimeType: z.string().min(3).max(80),
      fileSizeBytes: z.number().int().positive(),
      idempotencyKey: z.string().max(128).optional(),
    })
  ),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const admin = req.centralAdmin!;
      const data = await centralMarketplaceService.initCentralProductImageUpload(
        admin.adminUserId,
        req.body
      );
      res.status(201).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

router.put(
  '/shop-admin/media/:assetId/upload',
  requireCentralPermission('central.marketplace.products.moderate'),
  express.raw({ type: '*/*', limit: '6mb' }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const admin = req.centralAdmin!;
      const buffer = Buffer.isBuffer(req.body) ? req.body : Buffer.from(req.body || '');
      const data = await centralMarketplaceService.uploadCentralProductImageBinary(
        admin.adminUserId,
        req.params.assetId!,
        buffer
      );
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
