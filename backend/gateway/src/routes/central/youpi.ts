/**
 * GymDeck Central — YouPI-PG Control Plane Routes (`/v1/central/youpi`)
 */

import { Router, Request, Response, NextFunction } from 'express';
import { centralAdminApiRateLimiter } from '../../../../shared/central-security';
import {
  requireCentralAuth,
  requireCentralMfa,
  requireCentralPermission,
} from '../../middleware/centralAuthMiddleware';
import { youpiGatewayService } from '../../../../services/payments/youpiGatewayService';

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
      const data = await youpiGatewayService.getCentralOverview();
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/health-check',
  requireCentralPermission('central.marketplace.read'),
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const health = await youpiGatewayService.testGatewayHealth();
      res.status(200).json({ success: true, data: health });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
