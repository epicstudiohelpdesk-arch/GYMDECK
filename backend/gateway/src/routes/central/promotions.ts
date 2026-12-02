/**
 * GymDeck Central — Remote Promotional Manifest & Delivery Event Routes (`/v1/central/promotions/v1`)
 */

import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { getCentralConfig } from '../../../../shared/central-config';
import { validateBody, validateQuery } from '../../../../shared/validation/validateRequest';
import { centralPromoRateLimiter } from '../../../../shared/central-security';
import { getSignedPromoManifest, recordPromoDeliveryEvents } from '../../../../services/central';

const router: Router = Router();

const PromoManifestQuerySchema = z.object({
  applicationKey: z.enum(['DESKTOP', 'OWNER_MOBILE', 'MEMBER_MOBILE']),
  platform: z.enum(['WINDOWS', 'MACOS', 'LINUX', 'ANDROID', 'IOS']),
  appVersion: z.string().min(1).max(40),
  gymId: z.string().max(128).optional(),
});

const PromoDeliveryEventItemSchema = z.object({
  eventId: z.string().min(8).max(128),
  campaignId: z.string().uuid(),
  applicationKey: z.enum(['DESKTOP', 'OWNER_MOBILE', 'MEMBER_MOBILE']),
  placementKey: z.string().min(1).max(80),
  installationId: z.string().max(128).optional(),
  platform: z.enum(['WINDOWS', 'MACOS', 'LINUX', 'ANDROID', 'IOS']),
  appVersion: z.string().min(1).max(40),
  eventType: z.enum([
    'PUBLISHED',
    'CONFIG_DELIVERED',
    'AD_RENDERED',
    'AD_VIEWED',
    'AD_CLICKED',
    'CTA_CONVERTED',
    'DELIVERY_FAILED',
  ]),
  occurredAt: z.string().datetime(),
  metadata: z.record(z.unknown()).optional(),
});

const PromoEventsBatchSchema = z.object({
  events: z.array(PromoDeliveryEventItemSchema).min(1).max(100),
});

router.get(
  '/v1/manifest',
  centralPromoRateLimiter,
  validateQuery(PromoManifestQuerySchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const cfg = getCentralConfig();
      const q = req.query as z.infer<typeof PromoManifestQuerySchema>;
      const manifest = await getSignedPromoManifest({
        applicationKey: q.applicationKey,
        platform: q.platform,
        appVersion: q.appVersion,
        externalGymId: q.gymId,
      });

      res.setHeader('Cache-Control', `public, max-age=${cfg.promoManifestTtlSeconds}`);
      res.status(200).json({ success: true, data: manifest });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/v1/events',
  centralPromoRateLimiter,
  validateBody(PromoEventsBatchSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await recordPromoDeliveryEvents(req.body.events);
      res.status(202).json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
