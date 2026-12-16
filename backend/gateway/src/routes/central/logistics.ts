/**
 * GymDeck Central — Logistics Control Plane Routes (`/v1/central/logistics`)
 */

import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { validateBody } from '../../../../shared/validation/validateRequest';
import { centralAdminApiRateLimiter } from '../../../../shared/central-security';
import {
  requireCentralAuth,
  requireCentralMfa,
  requireCentralPermission,
} from '../../middleware/centralAuthMiddleware';
import {
  logisticsCodAndReturnsService,
  logisticsGatewayService,
} from '../../../../services/logistics';
import { recordCentralAuditLog } from '../../../../services/central';

const router: Router = Router();

router.use((_req, res, next) => {
  res.setHeader('Cache-Control', 'no-store');
  next();
});
router.use(centralAdminApiRateLimiter);
router.use(requireCentralAuth);
router.use(requireCentralMfa);

router.get(
  '/overview',
  requireCentralPermission('central.marketplace.read'),
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await logisticsGatewayService.getCentralLogisticsOverview();
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/providers/:providerKey/health-check',
  requireCentralPermission('central.marketplace.read'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await logisticsGatewayService.testProviderHealth(req.params.providerKey!);
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  '/providers/:providerKey/pickup-locations',
  requireCentralPermission('central.marketplace.read'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const locations = await logisticsGatewayService.getProviderPickupLocations(
        req.params.providerKey!
      );
      res.status(200).json({ success: true, data: { locations } });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/serviceability',
  requireCentralPermission('central.marketplace.read'),
  validateBody(
    z.object({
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
    })
  ),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await logisticsGatewayService.checkServiceabilityAndCompareRates(req.body);
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  '/shipments',
  requireCentralPermission('central.marketplace.read'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const shipments = await logisticsGatewayService.listShipmentsForCentralAdmin({
        search: typeof req.query.search === 'string' ? req.query.search : undefined,
        status: typeof req.query.status === 'string' ? req.query.status : undefined,
        sellerId: typeof req.query.sellerId === 'string' ? req.query.sellerId : undefined,
        courier: typeof req.query.courier === 'string' ? req.query.courier : undefined,
      });
      res.status(200).json({ success: true, data: { shipments } });
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  '/shipments/:id',
  requireCentralPermission('central.marketplace.read'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await logisticsGatewayService.getCentralShipmentDetail(req.params.id!);
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/shipments/:id/pickup',
  requireCentralPermission('central.marketplace.config.manage'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const admin = req.centralAdmin!;
      const shipment = await logisticsGatewayService.schedulePickupForShipment({
        shipmentId: req.params.id!,
        actorType: 'CENTRAL_ADMIN',
        actorId: admin.adminUserId,
      });
      res.status(200).json({ success: true, data: { shipment } });
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  '/cod',
  requireCentralPermission('central.marketplace.read'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const transactions = await logisticsCodAndReturnsService.listCodTransactions(
        typeof req.query.status === 'string' ? req.query.status : undefined
      );
      res.status(200).json({ success: true, data: { transactions } });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/cod/:id/reconcile',
  requireCentralPermission('central.marketplace.payouts.settle'),
  validateBody(
    z.object({
      remittedMinor: z.number().int().min(0),
      providerFeeMinor: z.number().int().min(0).optional(),
      remittanceRef: z.string().min(3).max(120),
      notes: z.string().max(1000).optional(),
    })
  ),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const admin = req.centralAdmin!;
      const record = await logisticsCodAndReturnsService.recordCodRemittance({
        codTransactionId: req.params.id!,
        ...req.body,
      });
      await recordCentralAuditLog({
        actorAdminId: admin.adminUserId,
        actorEmail: admin.email,
        actorRoleKey: admin.roleKey,
        action: 'logistics.cod.reconcile',
        resourceType: 'COD_TRANSACTION',
        resourceId: req.params.id!,
        ipAddress: req.ip ?? null,
        metadata: { remittanceRef: req.body.remittanceRef, status: record.codStatus },
      });
      res.status(200).json({ success: true, data: { record } });
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  '/ndr',
  requireCentralPermission('central.marketplace.read'),
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const ndr = await logisticsCodAndReturnsService.listNdrRecords();
      res.status(200).json({ success: true, data: { ndr } });
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  '/rto',
  requireCentralPermission('central.marketplace.read'),
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const rto = await logisticsCodAndReturnsService.listRtoRecords();
      res.status(200).json({ success: true, data: { rto } });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/returns/:returnId/reverse-pickup',
  requireCentralPermission('central.marketplace.disputes.manage'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const record = await logisticsCodAndReturnsService.createReverseReturnShipment(
        req.params.returnId!
      );
      res.status(201).json({ success: true, data: { record } });
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  '/policies',
  requireCentralPermission('central.marketplace.read'),
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const policies = await logisticsCodAndReturnsService.listShippingPolicies();
      res.status(200).json({ success: true, data: { policies } });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/policies',
  requireCentralPermission('central.marketplace.config.manage'),
  validateBody(
    z.object({
      policyKey: z.string().min(2).max(64),
      name: z.string().min(2).max(150),
      model: z.enum([
        'CUSTOMER_PAID',
        'SELLER_PAID',
        'PLATFORM_FREE',
        'CONDITIONAL_FREE',
        'FLAT_RATE',
        'SUBSIDIZED',
      ]),
      flatRateMinor: z.number().int().min(0),
      freeShippingThresholdMinor: z.number().int().min(0),
      maxPlatformSubsidyMinor: z.number().int().min(0),
      sellerShareBps: z.number().int().min(0).max(10000),
      codFeeMinor: z.number().int().min(0),
      selectionStrategy: z.enum(['LOWEST_COST', 'FASTEST', 'BALANCED', 'MANUAL']),
    })
  ),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const policy = await logisticsCodAndReturnsService.upsertShippingPolicy(req.body);
      res.status(200).json({ success: true, data: { policy } });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
