/**
 * GymDeck Marketplace — Courier Aggregator Webhook Ingress (`/v1/webhooks/courier`)
 */

import { Router, Request, Response, NextFunction } from 'express';
import { resourceRateLimiter } from '../../../shared/security/rateLimiter';
import { marketplaceFulfilmentService, CourierProviderKey } from '../../../services/marketplace';

const router: Router = Router();

router.post(
  '/:provider',
  resourceRateLimiter.webhookIngress,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const rawProvider = (req.params.provider || '').toUpperCase() as CourierProviderKey;
      const rawBody = (req as any).rawBody || JSON.stringify(req.body);
      const signature =
        (req.headers['x-courier-signature'] as string | undefined) ||
        (req.headers['x-shiprocket-signature'] as string | undefined) ||
        (req.headers['x-delhivery-signature'] as string | undefined);

      const result = await marketplaceFulfilmentService.handleCourierWebhook(
        rawProvider,
        rawBody,
        signature,
        req.body || {}
      );
      res.status(200).json({ success: true, ...result });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
