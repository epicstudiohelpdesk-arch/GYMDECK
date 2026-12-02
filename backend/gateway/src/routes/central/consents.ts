/**
 * GymDeck Central — Consent & Privacy Intelligence Routes (`/v1/central/consents`)
 *
 * Strictly read-only: exposes aggregated privacy metrics, pseudonymous
 * purpose-scoped consent records, and immutable consent history events.
 */

import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { AppError } from '../../../../shared/errors';
import { validateQuery } from '../../../../shared/validation/validateRequest';
import { centralAdminApiRateLimiter } from '../../../../shared/central-security';
import {
  getCentralConsentById,
  getCentralConsentsSummary,
  hasCentralPermission,
  listCentralConsents,
  recordCentralAuditLog,
} from '../../../../services/central';
import {
  requireCentralAuth,
  requireCentralMfa,
  requireCentralPermission,
} from '../../middleware/centralAuthMiddleware';

const router: Router = Router();
const UuidSchema = z.string().uuid();

const ListConsentsQuerySchema = z.object({
  search: z.string().max(120).optional(),
  purpose: z
    .enum([
      'GYM_OPERATIONAL',
      'GYM_PROMOTIONAL',
      'GYMDECK_PROMOTIONAL',
      'MEMBER_APP_NOTIFICATIONS',
    ])
    .optional(),
  status: z.enum(['GRANTED', 'DENIED', 'WITHDRAWN', 'UNKNOWN']).optional(),
  collectionSource: z.string().max(64).optional(),
  gymId: z.string().uuid().optional(),
  fromDate: z.string().max(40).optional(),
  toDate: z.string().max(40).optional(),
  requiresAttention: z
    .enum(['true', 'false'])
    .transform((v) => v === 'true')
    .optional(),
  sortBy: z.enum(['recordedAt', 'updatedAt', 'withdrawnAt', 'purpose', 'status']).optional(),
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
  '/summary',
  requireCentralPermission('central.consents.summary.read'),
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await getCentralConsentsSummary();
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  '/',
  requireCentralPermission('central.consents.read'),
  validateQuery(ListConsentsQuerySchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const q = req.query as unknown as z.infer<typeof ListConsentsQuerySchema>;
      const data = await listCentralConsents(q);
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  '/:id',
  requireCentralPermission('central.consents.read'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsedId = UuidSchema.safeParse(req.params.id);
      if (!parsedId.success) {
        throw AppError.validation('Invalid consent record UUID parameter', {
          id: ['Must be a valid UUID'],
        });
      }

      const includeHistory = hasCentralPermission(
        req.centralAdmin!.permissions,
        'central.consents.history.read'
      );

      const data = await getCentralConsentById(parsedId.data, { includeHistory });

      if (includeHistory) {
        await recordCentralAuditLog({
          actorAdminId: req.centralAdmin!.adminUserId,
          actorEmail: req.centralAdmin!.email,
          actorRoleKey: req.centralAdmin!.roleKey,
          action: 'CENTRAL_CONSENT_HISTORY_READ',
          resourceType: 'CENTRAL_CONSENT_RECORD',
          resourceId: parsedId.data,
          outcome: 'SUCCESS',
          requestId: req.headers['x-request-id'] ? String(req.headers['x-request-id']) : null,
          ipAddress: req.ip ?? null,
          userAgent: req.headers['user-agent'] ?? null,
          metadata: {
            purpose: data.record.purpose,
            eventCount: data.events.length,
          },
        });
      }

      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
