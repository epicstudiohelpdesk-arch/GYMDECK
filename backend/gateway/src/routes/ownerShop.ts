/**
 * GymDeck Marketplace — Owner / Seller Operations Routes (`/v1/owner/shop`)
 */

import { Router, Request } from 'express';
import express from 'express';
import { z } from 'zod';
import { requirePermission, requireRole } from '../middleware/rbacMiddleware';
import { AppError } from '../../../shared/errors';
import { validateBody } from '../../../shared/validation';
import {
  marketplaceCatalogService,
  marketplaceFulfilmentService,
  marketplaceMediaService,
  marketplaceOrderService,
  marketplaceSellerService,
  PRODUCT_CATEGORIES,
} from '../../../services/marketplace';

const router: Router = Router();

// AUD-04: Restrict all seller KYC, bank/UPI, catalog, order & payout operations to OWNER / MANAGER
router.use(requireRole(['OWNER', 'MANAGER']));

function ownerCtx(req: Request) {
  const gymId = req.user?.gymId;
  const userId = req.user?.userId || req.user?.sub;
  if (!gymId || !userId) {
    throw AppError.forbidden('Owner gym context is missing.');
  }
  return { gymId, userId };
}

async function resolveApprovedOrExistingSellerId(gymId: string): Promise<string> {
  const seller = await marketplaceSellerService.getSellerForGym(gymId);
  if (!seller) {
    throw AppError.notFound('Seller onboarding profile not found. Complete "Become a Seller" first.');
  }
  return seller.id;
}

const ApplySellerSchema = z.object({
  businessName: z.string().min(2).max(255),
  displayName: z.string().min(2).max(150),
  pan: z.string().min(10).max(10),
  gstin: z.string().max(15).optional().nullable(),
  fssaiNumber: z.string().max(20).optional().nullable(),
  payoutUpiVpa: z.string().max(255).optional().nullable(),
  payoutBankAccount: z.string().max(32).optional().nullable(),
  payoutBankIfsc: z.string().max(16).optional().nullable(),
  payoutBankBeneficiary: z.string().max(150).optional().nullable(),
  city: z.string().max(100).optional().nullable(),
  state: z.string().max(100).optional().nullable(),
  pincode: z.string().max(10).optional().nullable(),
  businessType: z.string().max(80).optional().nullable(),
  ownerName: z.string().max(150).optional().nullable(),
  businessEmail: z.string().max(255).optional().nullable(),
  registeredMobile: z.string().max(32).optional().nullable(),
  categories: z.array(z.string().max(100)).max(20).optional(),
  storeLogoUrl: z.string().max(2048).optional().nullable(),
  storeBannerUrl: z.string().max(2048).optional().nullable(),
  storeDescription: z.string().max(2000).optional().nullable(),
  storeContactNumber: z.string().max(32).optional().nullable(),
  supportEmail: z.string().max(255).optional().nullable(),
  operatingHours: z.string().max(150).optional().nullable(),
  country: z.string().max(80).optional().nullable(),
  addressLine: z.string().max(1000).optional().nullable(),
  landmark: z.string().max(255).optional().nullable(),
  fulfilmentPrefs: z.record(z.unknown()).optional(),
  signature: z
    .object({
      mode: z.enum(['draw', 'create']),
      typedName: z.string().max(120).optional(),
      paths: z.array(z.string().max(12000)).max(80).optional(),
      signedAt: z.string().max(64).optional(),
    })
    .optional()
    .nullable(),
  agreementsAccepted: z.boolean().optional(),
});

const KycDocSchema = z.object({
  docType: z.enum(['PAN', 'GST_CERT', 'FSSAI_LICENSE', 'CANCELLED_CHEQUE', 'ADDRESS_PROOF']),
  fileUrl: z.string().min(3).max(2048),
  mimeType: z.string().max(80).optional(),
  fileHashSha256: z.string().max(64).optional(),
});

const VariantInputSchema = z.object({
  variantId: z.string().uuid().optional(),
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

const CreateProductSchema = z.object({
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
  autoSubmit: z.boolean().optional(),
  variants: z.array(VariantInputSchema).min(1).max(20),
});

// 1. Seller Onboarding & KYC
router.get('/seller', requirePermission('settings.read'), async (req, res, next) => {
  try {
    const { gymId } = ownerCtx(req);
    const seller = await marketplaceSellerService.getSellerForGym(gymId);
    res.status(200).json({ success: true, data: { seller } });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/seller/apply',
  requirePermission('settings.write'),
  validateBody(ApplySellerSchema),
  async (req, res, next) => {
    try {
      const { gymId, userId } = ownerCtx(req);
      const seller = await marketplaceSellerService.applyOrUpdateSeller({
        ...req.body,
        sellerType: 'GYM_OWNER',
        gymId,
        ownerUserId: userId,
      });
      res.status(201).json({ success: true, data: { seller } });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/seller/kyc',
  requirePermission('settings.write'),
  validateBody(KycDocSchema),
  async (req, res, next) => {
    try {
      const { gymId } = ownerCtx(req);
      const sellerId = await resolveApprovedOrExistingSellerId(gymId);
      const document = await marketplaceSellerService.addKycDocument({
        sellerId,
        ...req.body,
      });
      res.status(201).json({ success: true, data: { document } });
    } catch (err) {
      next(err);
    }
  }
);

router.post('/seller/submit', requirePermission('settings.write'), async (req, res, next) => {
  try {
    const { gymId } = ownerCtx(req);
    const sellerId = await resolveApprovedOrExistingSellerId(gymId);
    const seller = await marketplaceSellerService.submitForReview(sellerId);
    res.status(200).json({ success: true, data: { seller } });
  } catch (err) {
    next(err);
  }
});

router.delete('/seller', requirePermission('settings.write'), async (req, res, next) => {
  try {
    const { gymId } = ownerCtx(req);
    const result = await marketplaceSellerService.deleteSellerForGym(gymId);
    res.status(200).json({ success: true, data: result });
  } catch (err) {
    next(err);
  }
});

// 2. Seller Catalog & Variants
router.get('/products', requirePermission('settings.read'), async (req, res, next) => {
  try {
    const { gymId } = ownerCtx(req);
    const seller = await marketplaceSellerService.getSellerForGym(gymId);
    if (!seller) {
      res.status(200).json({ success: true, data: { products: [] } });
      return;
    }
    const products = await marketplaceCatalogService.listSellerProducts(seller.id);
    res.status(200).json({ success: true, data: { products } });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/products',
  requirePermission('settings.write'),
  validateBody(CreateProductSchema),
  async (req, res, next) => {
    try {
      const { gymId } = ownerCtx(req);
      const sellerId = await resolveApprovedOrExistingSellerId(gymId);
      const product = await marketplaceCatalogService.createProduct({
        ...req.body,
        sellerId,
        gymId,
      });
      res.status(201).json({ success: true, data: { product } });
    } catch (err) {
      next(err);
    }
  }
);

router.put(
  '/products/:productId/variants',
  requirePermission('settings.write'),
  validateBody(VariantInputSchema),
  async (req, res, next) => {
    try {
      const { gymId } = ownerCtx(req);
      const sellerId = await resolveApprovedOrExistingSellerId(gymId);
      const variant = await marketplaceCatalogService.upsertVariant(
        sellerId,
        req.params.productId!,
        req.body
      );
      res.status(200).json({ success: true, data: { variant } });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/products/:productId/submit',
  requirePermission('settings.write'),
  async (req, res, next) => {
    try {
      const { gymId } = ownerCtx(req);
      const sellerId = await resolveApprovedOrExistingSellerId(gymId);
      const product = await marketplaceCatalogService.submitForModeration(
        sellerId,
        req.params.productId!
      );
      res.status(200).json({ success: true, data: { product } });
    } catch (err) {
      next(err);
    }
  }
);

// 3. Seller Orders & Fulfilment
router.get('/orders', requirePermission('payments.read'), async (req, res, next) => {
  try {
    const { gymId } = ownerCtx(req);
    const seller = await marketplaceSellerService.getSellerForGym(gymId);
    if (!seller) {
      res.status(200).json({ success: true, data: { orders: [] } });
      return;
    }
    const orders = await marketplaceOrderService.listSellerOrders(
      seller.id,
      typeof req.query.status === 'string' ? req.query.status : undefined
    );
    res.status(200).json({ success: true, data: { orders } });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/orders/:orderId/confirm-counter-payment',
  requirePermission('payments.write'),
  async (req, res, next) => {
    try {
      const { gymId } = ownerCtx(req);
      const sellerId = await resolveApprovedOrExistingSellerId(gymId);
      const data = await marketplaceOrderService.ownerConfirmCounterPayment(
        sellerId,
        req.params.orderId!
      );
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

router.post('/orders/:orderId/accept', requirePermission('payments.write'), async (req, res, next) => {
  try {
    const { gymId } = ownerCtx(req);
    const sellerId = await resolveApprovedOrExistingSellerId(gymId);
    const order = await marketplaceFulfilmentService.acceptOrder(sellerId, req.params.orderId!);
    res.status(200).json({ success: true, data: { order } });
  } catch (err) {
    next(err);
  }
});

router.post('/orders/:orderId/pack', requirePermission('payments.write'), async (req, res, next) => {
  try {
    const { gymId } = ownerCtx(req);
    const sellerId = await resolveApprovedOrExistingSellerId(gymId);
    const order = await marketplaceFulfilmentService.packOrder(sellerId, req.params.orderId!);
    res.status(200).json({ success: true, data: { order } });
  } catch (err) {
    next(err);
  }
});

router.post(
  '/orders/:orderId/ready-pickup',
  requirePermission('payments.write'),
  async (req, res, next) => {
    try {
      const { gymId } = ownerCtx(req);
      const sellerId = await resolveApprovedOrExistingSellerId(gymId);
      const result = await marketplaceFulfilmentService.markReadyForPickup(
        sellerId,
        req.params.orderId!
      );
      res.status(200).json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/orders/:orderId/verify-pickup-otp',
  requirePermission('payments.write'),
  validateBody(z.object({ otp: z.string().regex(/^\d{6}$/) })),
  async (req, res, next) => {
    try {
      const { gymId } = ownerCtx(req);
      const sellerId = await resolveApprovedOrExistingSellerId(gymId);
      const result = await marketplaceFulfilmentService.verifyPickupOtpAndDeliver(
        sellerId,
        req.params.orderId!,
        req.body.otp
      );
      res.status(200).json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/orders/:orderId/dispatch',
  requirePermission('payments.write'),
  validateBody(
    z.object({
      provider: z.enum(['SELLER_OWN', 'SHIPROCKET', 'DELHIVERY']).optional(),
      courierName: z.string().max(100).optional(),
      awbNumber: z.string().max(100).optional(),
      trackingUrl: z.string().max(1024).optional(),
    })
  ),
  async (req, res, next) => {
    try {
      const { gymId } = ownerCtx(req);
      const sellerId = await resolveApprovedOrExistingSellerId(gymId);
      const result = await marketplaceFulfilmentService.dispatchOrder(
        sellerId,
        req.params.orderId!,
        req.body
      );
      res.status(200).json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/orders/:orderId/deliver-self',
  requirePermission('payments.write'),
  validateBody(z.object({ proofOfDeliveryUrl: z.string().max(2048).optional() })),
  async (req, res, next) => {
    try {
      const { gymId } = ownerCtx(req);
      const sellerId = await resolveApprovedOrExistingSellerId(gymId);
      const result = await marketplaceFulfilmentService.markSelfDeliveryDelivered(
        sellerId,
        req.params.orderId!,
        req.body.proofOfDeliveryUrl
      );
      res.status(200).json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/orders/:orderId/dispute',
  requirePermission('payments.write'),
  validateBody(
    z.object({
      subject: z.string().min(3).max(200),
      description: z.string().min(5).max(3000),
    })
  ),
  async (req, res, next) => {
    try {
      const { gymId } = ownerCtx(req);
      const sellerId = await resolveApprovedOrExistingSellerId(gymId);
      const dispute = await marketplaceFulfilmentService.createDispute({
        orderId: req.params.orderId!,
        actorType: 'SELLER',
        actorId: sellerId,
        ...req.body,
      });
      res.status(201).json({ success: true, data: { dispute } });
    } catch (err) {
      next(err);
    }
  }
);

// 4. Seller Payouts & Financial Ledger
router.get('/payouts', requirePermission('payments.read'), async (req, res, next) => {
  try {
    const { gymId } = ownerCtx(req);
    const seller = await marketplaceSellerService.getSellerForGym(gymId);
    if (!seller) {
      res.status(200).json({
        success: true,
        data: {
          totals: { inHoldMinor: 0, eligibleMinor: 0, settledMinor: 0, commissionTotalMinor: 0 },
          payouts: [],
          ledger: [],
        },
      });
      return;
    }
    const summary = await marketplaceFulfilmentService.getSellerPayoutSummary(seller.id);
    res.status(200).json({ success: true, data: summary });
  } catch (err) {
    next(err);
  }
});

// 5. Native Media & Private KYC Upload Lifecycle
router.post(
  '/media/init',
  requirePermission('settings.write'),
  validateBody(
    z.object({
      category: z.enum(['PRODUCT_IMAGE', 'KYC_DOCUMENT']),
      originalName: z.string().min(1).max(255),
      mimeType: z.string().min(3).max(80),
      fileSizeBytes: z.number().int().positive(),
      idempotencyKey: z.string().max(128).optional(),
    })
  ),
  async (req, res, next) => {
    try {
      const { gymId, userId } = ownerCtx(req);
      const sellerId = await marketplaceSellerService.getOrCreateDraftSellerForGym(gymId, userId);
      const data = await marketplaceMediaService.initUpload({
        sellerId,
        ...req.body,
      });
      res.status(201).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

router.put(
  '/media/:assetId/upload',
  requirePermission('settings.write'),
  express.raw({ type: '*/*', limit: '12mb' }),
  async (req, res, next) => {
    try {
      const { gymId, userId } = ownerCtx(req);
      const sellerId = await marketplaceSellerService.getOrCreateDraftSellerForGym(gymId, userId);
      const buffer = Buffer.isBuffer(req.body) ? req.body : Buffer.from(req.body || '');
      const data = await marketplaceMediaService.uploadBinary({
        sellerId,
        assetId: req.params.assetId!,
        buffer,
      });
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

router.get('/media/kyc/:assetId/signed-url', requirePermission('settings.read'), async (req, res, next) => {
  try {
    const { gymId } = ownerCtx(req);
    const sellerId = await resolveApprovedOrExistingSellerId(gymId);
    const data = await marketplaceMediaService.getSignedKycUrlForSeller(
      sellerId,
      req.params.assetId!
    );
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

router.delete('/media/:assetId', requirePermission('settings.write'), async (req, res, next) => {
  try {
    const { gymId } = ownerCtx(req);
    const sellerId = await resolveApprovedOrExistingSellerId(gymId);
    const data = await marketplaceMediaService.deleteMediaAsset(sellerId, req.params.assetId!);
    res.status(200).json({ success: true, data });
  } catch (err) {
    next(err);
  }
});

export default router;
