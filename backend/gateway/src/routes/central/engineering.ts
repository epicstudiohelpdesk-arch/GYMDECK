/**
 * GymDeck Central — Phase D8: Engineering & System Health Routes (`/v1/central/engineering`)
 */

import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { validateQuery } from '../../../../shared/validation/validateRequest';
import { centralAdminApiRateLimiter } from '../../../../shared/central-security';
import {
  getEngineeringConfiguration,
  getEngineeringEvents,
  getEngineeringReleases,
  getEngineeringSystemOverview,
} from '../../../../services/central';
import {
  requireCentralAuth,
  requireCentralMfa,
  requireCentralPermission,
} from '../../middleware/centralAuthMiddleware';

const router: Router = Router();

const EventsQuerySchema = z.object({
  applicationKey: z.enum(['DESKTOP', 'OWNER_MOBILE', 'MEMBER_MOBILE']).optional(),
  severity: z.enum(['INFO', 'WARN', 'ERROR', 'CRITICAL']).optional(),
  fromDate: z.string().max(40).optional(),
  toDate: z.string().max(40).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
});

router.use((_req, res, next) => {
  res.setHeader('Cache-Control', 'no-store');
  next();
});
router.use(centralAdminApiRateLimiter);
router.use(requireCentralAuth);
router.use(requireCentralMfa);

router.get(
  '/overview',
  requireCentralPermission('central.engineering.overview.read'),
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await getEngineeringSystemOverview();
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  '/releases',
  requireCentralPermission('central.engineering.releases.read'),
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await getEngineeringReleases();
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  '/events',
  requireCentralPermission('central.engineering.events.read'),
  validateQuery(EventsQuerySchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const q = req.query as unknown as z.infer<typeof EventsQuerySchema>;
      const data = await getEngineeringEvents(q);
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  '/configuration',
  requireCentralPermission('central.engineering.configuration.read'),
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await getEngineeringConfiguration();
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
