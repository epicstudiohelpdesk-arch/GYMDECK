/**
 * GymDeck Central — Executive Overview Routes (`/v1/central/overview`)
 */

import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { validateQuery } from '../../../../shared/validation/validateRequest';
import { centralAdminApiRateLimiter } from '../../../../shared/central-security';
import { getCentralExecutiveOverview } from '../../../../services/central';
import {
  requireCentralAuth,
  requireCentralMfa,
  requireCentralPermission,
} from '../../middleware/centralAuthMiddleware';

const router: Router = Router();

const OverviewQuerySchema = z.object({
  trendDays: z.coerce.number().int().min(7).max(90).optional(),
  activityLimit: z.coerce.number().int().min(1).max(50).optional(),
  activityOffset: z.coerce.number().int().min(0).optional(),
});

router.use((_req, res, next) => {
  res.setHeader('Cache-Control', 'no-store');
  next();
});

router.use(centralAdminApiRateLimiter);
router.use(requireCentralAuth);
router.use(requireCentralMfa);

router.get(
  '/',
  requireCentralPermission('central.overview.read'),
  validateQuery(OverviewQuerySchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const q = req.query as z.infer<typeof OverviewQuerySchema>;
      const overview = await getCentralExecutiveOverview({
        trendDays: q.trendDays,
        activityLimit: q.activityLimit,
        activityOffset: q.activityOffset,
      });
      res.status(200).json({ success: true, data: overview });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
