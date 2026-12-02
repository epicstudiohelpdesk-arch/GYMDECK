/**
 * GymDeck Central — Installation Intelligence Routes (`/v1/central/installations`)
 */

import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { AppError } from '../../../../shared/errors';
import { validateQuery } from '../../../../shared/validation/validateRequest';
import { centralAdminApiRateLimiter } from '../../../../shared/central-security';
import {
  getCentralInstallationById,
  getInstallationAnalytics,
  listCentralInstallations,
} from '../../../../services/central';
import {
  requireCentralAuth,
  requireCentralMfa,
  requireCentralPermission,
} from '../../middleware/centralAuthMiddleware';

const router: Router = Router();

const UuidSchema = z.string().uuid();

const AnalyticsQuerySchema = z.object({
  trendDays: z.coerce.number().int().min(7).max(90).optional(),
});

const ListInstallationsQuerySchema = z.object({
  search: z.string().max(120).optional(),
  applicationKey: z.enum(['DESKTOP', 'OWNER_MOBILE', 'MEMBER_MOBILE']).optional(),
  platform: z.enum(['WINDOWS', 'MACOS', 'LINUX', 'ANDROID', 'IOS']).optional(),
  appVersion: z.string().max(40).optional(),
  releaseTrack: z.enum(['DEV', 'INTERNAL', 'CLOSED_TEST', 'PRODUCTION']).optional(),
  environment: z.enum(['TEST', 'PRODUCTION']).optional(),
  status: z.enum(['ACTIVE', 'STALE', 'UNINSTALLED', 'SUSPENDED']).optional(),
  sortBy: z.enum(['lastHeartbeatAt', 'installedAt', 'appVersion', 'applicationKey']).optional(),
  sortOrder: z.enum(['asc', 'desc']).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
  offset: z.coerce.number().int().min(0).optional(),
});

router.use((_req, res, next) => {
  res.setHeader('Cache-Control', 'no-store');
  next();
});

router.use(centralAdminApiRateLimiter);
router.use(requireCentralAuth);
router.use(requireCentralMfa);

// Registered BEFORE `/:id` so `/analytics` is never captured as an `:id` parameter
router.get(
  '/analytics',
  requireCentralPermission('central.installations.read'),
  validateQuery(AnalyticsQuerySchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const q = req.query as z.infer<typeof AnalyticsQuerySchema>;
      const data = await getInstallationAnalytics({ trendDays: q.trendDays });
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  '/',
  requireCentralPermission('central.installations.read'),
  validateQuery(ListInstallationsQuerySchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const q = req.query as z.infer<typeof ListInstallationsQuerySchema>;
      const data = await listCentralInstallations(q);
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  '/:id',
  requireCentralPermission('central.installations.read'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsedId = UuidSchema.safeParse(req.params.id);
      if (!parsedId.success) {
        throw AppError.validation('Invalid installation UUID parameter', {
          id: ['Must be a valid UUID'],
        });
      }
      const data = await getCentralInstallationById(parsedId.data);
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
