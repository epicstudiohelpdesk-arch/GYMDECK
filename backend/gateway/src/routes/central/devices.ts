/**
 * GymDeck Central — Device Registry Routes (`/v1/central/devices`)
 */

import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { AppError } from '../../../../shared/errors';
import { validateQuery } from '../../../../shared/validation/validateRequest';
import { centralAdminApiRateLimiter } from '../../../../shared/central-security';
import { getCentralDeviceById, listCentralDevices } from '../../../../services/central';
import {
  requireCentralAuth,
  requireCentralMfa,
  requireCentralPermission,
} from '../../middleware/centralAuthMiddleware';

const router: Router = Router();

const UuidSchema = z.string().uuid();

const ListDevicesQuerySchema = z.object({
  search: z.string().max(120).optional(),
  applicationKey: z.enum(['DESKTOP', 'OWNER_MOBILE', 'MEMBER_MOBILE']).optional(),
  platform: z.enum(['WINDOWS', 'MACOS', 'LINUX', 'ANDROID', 'IOS']).optional(),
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
  requireCentralPermission('central.installations.read'),
  validateQuery(ListDevicesQuerySchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const q = req.query as z.infer<typeof ListDevicesQuerySchema>;
      const data = await listCentralDevices(q);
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
        throw AppError.validation('Invalid device UUID parameter', {
          id: ['Must be a valid UUID'],
        });
      }
      const data = await getCentralDeviceById(parsedId.data);
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
