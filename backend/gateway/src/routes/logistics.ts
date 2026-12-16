/**
 * GymDeck Logistics Gateway (GLG) — Public Webhook Ingress, Member Tracking & Seller Fulfilment Routes
 */

import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { AppError } from '../../../shared/errors';
import { validateBody } from '../../../shared/validation';
import { resourceRateLimiter } from '../../../shared/security/rateLimiter';
import { requireAuth } from '../middleware/authMiddleware';
import { requireRole } from '../middleware/rbacMiddleware';
import { marketplaceSellerService } from '../../../services/marketplace';
import {
  logisticsCodAndReturnsService,
  logisticsGatewayService,
  logisticsWebhookAndTrackingService,
} from '../../../services/logistics';

const router: Router = Router();

// 1. Authenticated Provider Webhooks (Shiprocket x-api-key)
router.post(
  '/webhooks/:provider',
  resourceRateLimiter.webhookIngress,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const providerKey = (req.params.provider || 'SHIPROCKET').toUpperCase();
      const rawBody = (req as any).rawBody || JSON.stringify(req.body || {});
      const headers: Record<string, string | undefined> = {
        'x-api-key': req.headers['x-api-key'] as string | undefined,
        'x-shiprocket-signature': req.headers['x-shiprocket-signature'] as string | undefined,
        'x-courier-signature': req.headers['x-courier-signature'] as string | undefined,
      };
      const result = await logisticsWebhookAndTrackingService.ingestWebhook({
        providerKey,
        rawBody,
        headers,
        payload: req.body || {},
      });
      res.status(200).json({ success: true, ...result });
    } catch (err) {
      next(err);
    }
  }
);

// 2. Member Multi-Vendor Order & Shipment Tracking
router.get(
  '/member/orders/:checkoutGroupId/tracking',
  requireAuth,
  requireRole(['MEMBER']),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const memberId = req.user?.memberId;
      if (!memberId) throw AppError.forbidden('Member account context missing.');
      const data = await logisticsGatewayService.getParentCheckoutTracking(
        req.params.checkoutGroupId!,
        memberId
      );
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

// 3. Seller / Owner Logistics Operations (Strict Seller Isolation)
async function resolveSellerForOwnerRequest(req: Request): Promise<string> {
  const gymId = req.user?.gymId;
  if (!gymId) throw AppError.forbidden('Seller/Owner gym context is missing.');
  const seller = await marketplaceSellerService.getSellerForGym(gymId);
  if (!seller) throw AppError.notFound('Seller profile not found for this gym.');
  return seller.id;
}

const ServiceabilityBodySchema = z.object({
  providerKey: z.string().max(40).optional(),
  pickupPincode: z.string().min(4).max(12),
  deliveryPincode: z.string().min(4).max(12),
  weightGrams: z.number().int().positive().max(200000),
  lengthCm: z.number().int().positive().max(500).optional(),
  breadthCm: z.number().int().positive().max(500).optional(),
  heightCm: z.number().int().positive().max(500).optional(),
  isCod: z.boolean().default(false),
  orderSubtotalMinor: z.number().int().min(0).optional(),
  strategy: z.enum(['LOWEST_COST', 'FASTEST', 'BALANCED', 'MANUAL']).optional(),
  manualCourierId: z.string().max(64).optional(),
});

router.post(
  '/serviceability',
  requireAuth,
  requireRole(['OWNER', 'MANAGER']),
  validateBody(ServiceabilityBodySchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await logisticsGatewayService.checkServiceabilityAndCompareRates({
        ...req.body,
        gymId: req.user?.gymId ?? null,
      });
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/rates/compare',
  requireAuth,
  requireRole(['OWNER', 'MANAGER']),
  validateBody(ServiceabilityBodySchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await logisticsGatewayService.checkServiceabilityAndCompareRates({
        ...req.body,
        gymId: req.user?.gymId ?? null,
      });
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  '/seller/pickup-locations',
  requireAuth,
  requireRole(['OWNER', 'MANAGER']),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const sellerId = await resolveSellerForOwnerRequest(req);
      const locations = await logisticsGatewayService.listSellerPickupLocations(sellerId);
      res.status(200).json({ success: true, data: { locations } });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/seller/pickup-locations',
  requireAuth,
  requireRole(['OWNER', 'MANAGER']),
  validateBody(
    z.object({
      pickupLocationCode: z.string().min(2).max(120),
      contactName: z.string().min(2).max(150),
      contactEmail: z.string().email(),
      contactPhone: z.string().min(8).max(20),
      addressLine1: z.string().min(5).max(500),
      addressLine2: z.string().max(500).optional(),
      city: z.string().min(2).max(100),
      state: z.string().min(2).max(100),
      country: z.string().max(80).optional(),
      pincode: z.string().min(4).max(12),
      locationType: z.enum(['PICKUP', 'RETURN', 'BOTH']).optional(),
      isPrimary: z.boolean().optional(),
    })
  ),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const sellerId = await resolveSellerForOwnerRequest(req);
      const location = await logisticsGatewayService.registerSellerPickupLocation(sellerId, req.body);
      res.status(201).json({ success: true, data: { location } });
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  '/seller/shipments',
  requireAuth,
  requireRole(['OWNER', 'MANAGER']),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const sellerId = await resolveSellerForOwnerRequest(req);
      const shipments = await logisticsGatewayService.listShipmentsForSeller(sellerId);
      res.status(200).json({ success: true, data: { shipments } });
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  '/seller/shipments/:id',
  requireAuth,
  requireRole(['OWNER', 'MANAGER']),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const sellerId = await resolveSellerForOwnerRequest(req);
      const detail = await logisticsGatewayService.getShipmentTimelineForSeller(
        req.params.id!,
        sellerId
      );
      res.status(200).json({ success: true, data: detail });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/seller/orders/:orderId/book',
  requireAuth,
  requireRole(['OWNER', 'MANAGER']),
  validateBody(
    z.object({
      providerKey: z.string().max(40).optional(),
      courierCompanyId: z.string().max(64).optional(),
      strategy: z.enum(['LOWEST_COST', 'FASTEST', 'BALANCED', 'MANUAL']).optional(),
      weightGrams: z.number().int().positive().max(200000).optional(),
      lengthCm: z.number().int().positive().max(500).optional(),
      breadthCm: z.number().int().positive().max(500).optional(),
      heightCm: z.number().int().positive().max(500).optional(),
      pickupLocationId: z.string().uuid().optional(),
      idempotencyKey: z.string().max(160).optional(),
    })
  ),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const sellerId = await resolveSellerForOwnerRequest(req);
      const userId = req.user?.userId || req.user?.sub || sellerId;
      const result = await logisticsGatewayService.bookShipmentForSellerOrder({
        orderId: req.params.orderId!,
        sellerId,
        actorType: 'SELLER',
        actorId: userId,
        ...req.body,
      });
      res.status(201).json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/seller/shipments/:id/pickup',
  requireAuth,
  requireRole(['OWNER', 'MANAGER']),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const sellerId = await resolveSellerForOwnerRequest(req);
      const userId = req.user?.userId || req.user?.sub || sellerId;
      const shipment = await logisticsGatewayService.schedulePickupForShipment({
        shipmentId: req.params.id!,
        sellerId,
        actorType: 'SELLER',
        actorId: userId,
      });
      res.status(200).json({ success: true, data: { shipment } });
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  '/seller/ndr',
  requireAuth,
  requireRole(['OWNER', 'MANAGER']),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const sellerId = await resolveSellerForOwnerRequest(req);
      const ndr = await logisticsCodAndReturnsService.listNdrRecords(sellerId);
      res.status(200).json({ success: true, data: { ndr } });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/seller/ndr/:ndrId/resolve',
  requireAuth,
  requireRole(['OWNER', 'MANAGER']),
  validateBody(
    z.object({
      action: z.enum(['REATTEMPT_REQUESTED', 'RESOLVED', 'ESCALATED', 'RTO_CONVERTED']),
      notes: z.string().max(1000).optional(),
    })
  ),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const sellerId = await resolveSellerForOwnerRequest(req);
      const record = await logisticsCodAndReturnsService.resolveNdrCase({
        ndrId: req.params.ndrId!,
        sellerId,
        ...req.body,
      });
      res.status(200).json({ success: true, data: { record } });
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  '/seller/rto',
  requireAuth,
  requireRole(['OWNER', 'MANAGER']),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const sellerId = await resolveSellerForOwnerRequest(req);
      const rto = await logisticsCodAndReturnsService.listRtoRecords(sellerId);
      res.status(200).json({ success: true, data: { rto } });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/seller/rto/:rtoId/inspect',
  requireAuth,
  requireRole(['OWNER', 'MANAGER']),
  validateBody(
    z.object({
      restockInventory: z.boolean(),
      reverseShippingMinor: z.number().int().min(0).optional(),
    })
  ),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const sellerId = await resolveSellerForOwnerRequest(req);
      const record = await logisticsCodAndReturnsService.inspectAndRestockRto({
        rtoId: req.params.rtoId!,
        sellerId,
        ...req.body,
      });
      res.status(200).json({ success: true, data: { record } });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
