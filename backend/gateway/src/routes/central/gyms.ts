/**
 * GymDeck Central — Gym Registry Routes (`/v1/central/gyms`)
 */

import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { AppError } from '../../../../shared/errors';
import { validateQuery } from '../../../../shared/validation/validateRequest';
import { centralAdminApiRateLimiter } from '../../../../shared/central-security';
import {
  getCentralGymById,
  hasCentralPermission,
  listCentralGyms,
} from '../../../../services/central';
import {
  requireCentralAuth,
  requireCentralMfa,
  requireCentralPermission,
} from '../../middleware/centralAuthMiddleware';

const router: Router = Router();
const UuidSchema = z.string().uuid();

const ListGymsQuerySchema = z.object({
  search: z.string().max(120).optional(),
  status: z.enum(['ACTIVE', 'SUSPENDED', 'INACTIVE']).optional(),
  applicationKey: z.enum(['DESKTOP', 'OWNER_MOBILE', 'MEMBER_MOBILE']).optional(),
  sortBy: z.enum(['createdAt', 'gymName', 'lastSyncedAt']).optional(),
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

router.get(
  '/',
  requireCentralPermission('central.gyms.read'),
  validateQuery(ListGymsQuerySchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const q = req.query as z.infer<typeof ListGymsQuerySchema>;
      const canViewContact = hasCentralPermission(
        req.centralAdmin!.permissions,
        'central.owners.contact.read'
      );
      const data = await listCentralGyms(q, { canViewContact });
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  '/:id',
  requireCentralPermission('central.gyms.read'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsedId = UuidSchema.safeParse(req.params.id);
      if (!parsedId.success) {
        throw AppError.validation('Invalid gym UUID parameter', {
          id: ['Must be a valid UUID'],
        });
      }
      const canViewContact = hasCentralPermission(
        req.centralAdmin!.permissions,
        'central.owners.contact.read'
      );
      const data = await getCentralGymById(parsedId.data, { canViewContact });
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
