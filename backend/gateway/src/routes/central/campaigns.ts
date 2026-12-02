/**
 * GymDeck Central — Phase D5: Advertisement Studio Routes (`/v1/central/campaigns`)
 *
 * Internal campaign administration and lifecycle endpoints only.
 * Does NOT deliver campaigns to client apps or expose member-level PII.
 */

import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { AppError } from '../../../../shared/errors';
import { validateBody, validateQuery } from '../../../../shared/validation/validateRequest';
import { centralAdminApiRateLimiter } from '../../../../shared/central-security';
import {
  CAMPAIGN_STATUSES,
  createCentralCampaign,
  getCentralCampaignById,
  getCentralCampaignsSummary,
  listCentralCampaigns,
  transitionCentralCampaign,
  updateCentralCampaign,
} from '../../../../services/central';
import {
  requireCentralAuth,
  requireCentralMfa,
  requireCentralPermission,
} from '../../middleware/centralAuthMiddleware';

const router: Router = Router();
const UuidSchema = z.string().uuid();

const ApplicationKeySchema = z.enum(['DESKTOP', 'OWNER_MOBILE', 'MEMBER_MOBILE']);
const PlatformSchema = z.enum(['WINDOWS', 'MACOS', 'LINUX', 'ANDROID', 'IOS']);

const AssetMetadataSchema = z.object({
  fileName: z.string().min(1).max(120),
  storageKey: z.string().min(1).max(255),
  mimeType: z.string().min(1).max(64),
  sizeBytes: z.number().int().positive(),
  width: z.number().int().positive().optional(),
  height: z.number().int().positive().optional(),
  sha256: z.string().max(128).optional(),
});

const TargetingSchema = z.object({
  applications: z.array(ApplicationKeySchema).min(1),
  platforms: z.array(PlatformSchema).min(1),
  minAppVersion: z.string().max(40).nullable().optional(),
  maxAppVersion: z.string().max(40).nullable().optional(),
  releaseTrack: z.string().max(40).nullable().optional(),
  gymIds: z.array(z.string().uuid()).max(100).optional(),
  cohortTags: z.array(z.string().max(64)).max(20).optional(),
});

const CreateCampaignSchema = z.object({
  campaignKey: z.string().min(2).max(80).regex(/^[a-zA-Z0-9_-]+$/),
  name: z.string().min(2).max(160),
  description: z.string().max(2000).nullable().optional(),
  objective: z.string().max(120).nullable().optional(),
  campaignType: z.string().max(60).optional(),
  headline: z.string().min(2).max(160),
  bodyCopy: z.string().max(2000).nullable().optional(),
  ctaLabel: z.string().max(60).nullable().optional(),
  ctaTargetUrl: z.string().max(500).nullable().optional(),
  mediaUrl: z.string().max(500).nullable().optional(),
  assetMetadata: AssetMetadataSchema.nullable().optional(),
  priority: z.number().int().min(1).max(1000).optional(),
  startsAt: z.string().datetime().nullable().optional(),
  endsAt: z.string().datetime().nullable().optional(),
  timezone: z.string().min(1).max(64).optional(),
  frequencyCap: z
    .object({
      maxImpressionsPerUser: z.number().int().min(1).max(100).optional(),
      windowHours: z.number().int().min(1).max(720).optional(),
    })
    .nullable()
    .optional(),
  targeting: TargetingSchema,
  consentPurpose: z.string().max(64).optional(),
});

const UpdateCampaignSchema = CreateCampaignSchema.omit({ campaignKey: true }).partial();

const ListCampaignsQuerySchema = z.object({
  search: z.string().max(120).optional(),
  status: z.enum(CAMPAIGN_STATUSES).optional(),
  applicationKey: ApplicationKeySchema.optional(),
  platform: PlatformSchema.optional(),
  fromDate: z.string().max(40).optional(),
  toDate: z.string().max(40).optional(),
  sortBy: z.enum(['createdAt', 'updatedAt', 'startsAt', 'priority', 'name']).optional(),
  sortOrder: z.enum(['asc', 'desc']).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
  offset: z.coerce.number().int().min(0).optional(),
});

const NoteBodySchema = z.object({
  note: z.string().max(1000).optional(),
});

const ScheduleBodySchema = z.object({
  startsAt: z.string().datetime(),
  endsAt: z.string().datetime().optional(),
  timezone: z.string().min(1).max(64).optional(),
  note: z.string().max(1000).optional(),
});

function buildActor(req: Request) {
  return {
    adminUserId: req.centralAdmin!.adminUserId,
    email: req.centralAdmin!.email,
    roleKey: req.centralAdmin!.roleKey,
    requestId: req.headers['x-request-id'] ? String(req.headers['x-request-id']) : null,
    ipAddress: req.ip ?? null,
  };
}

function parseUuidParam(id: string | undefined): string {
  const parsed = UuidSchema.safeParse(id);
  if (!parsed.success) {
    throw AppError.validation('Invalid campaign UUID parameter', {
      id: ['Must be a valid UUID'],
    });
  }
  return parsed.data;
}

router.use((_req, res, next) => {
  res.setHeader('Cache-Control', 'no-store');
  next();
});

router.use(centralAdminApiRateLimiter);
router.use(requireCentralAuth);
router.use(requireCentralMfa);

router.get(
  '/summary',
  requireCentralPermission('central.campaigns.summary.read'),
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await getCentralCampaignsSummary();
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  '/',
  requireCentralPermission('central.campaigns.read'),
  validateQuery(ListCampaignsQuerySchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const q = req.query as unknown as z.infer<typeof ListCampaignsQuerySchema>;
      const data = await listCentralCampaigns(q);
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  '/:id',
  requireCentralPermission('central.campaigns.read'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = parseUuidParam(req.params.id);
      const data = await getCentralCampaignById(id);
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/',
  requireCentralPermission('central.campaigns.create'),
  validateBody(CreateCampaignSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await createCentralCampaign(req.body, buildActor(req));
      res.status(201).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

router.patch(
  '/:id',
  requireCentralPermission('central.campaigns.update'),
  validateBody(UpdateCampaignSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = parseUuidParam(req.params.id);
      const data = await updateCentralCampaign(id, req.body, buildActor(req));
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/:id/submit',
  requireCentralPermission('central.campaigns.submit'),
  validateBody(NoteBodySchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = parseUuidParam(req.params.id);
      const data = await transitionCentralCampaign(id, 'PENDING_REVIEW', buildActor(req), {
        note: req.body?.note,
      });
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/:id/approve',
  requireCentralPermission('central.campaigns.approve'),
  validateBody(NoteBodySchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = parseUuidParam(req.params.id);
      const data = await transitionCentralCampaign(id, 'APPROVED', buildActor(req), {
        note: req.body?.note,
      });
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/:id/reject',
  requireCentralPermission('central.campaigns.approve'),
  validateBody(NoteBodySchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = parseUuidParam(req.params.id);
      const data = await transitionCentralCampaign(id, 'REJECTED', buildActor(req), {
        note: req.body?.note,
      });
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/:id/schedule',
  requireCentralPermission('central.campaigns.publish'),
  validateBody(ScheduleBodySchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = parseUuidParam(req.params.id);
      const data = await transitionCentralCampaign(id, 'SCHEDULED', buildActor(req), req.body);
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/:id/publish',
  requireCentralPermission('central.campaigns.publish'),
  validateBody(NoteBodySchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = parseUuidParam(req.params.id);
      const data = await transitionCentralCampaign(id, 'PUBLISHED', buildActor(req), {
        note: req.body?.note,
      });
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/:id/pause',
  requireCentralPermission('central.campaigns.pause'),
  validateBody(NoteBodySchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = parseUuidParam(req.params.id);
      const data = await transitionCentralCampaign(id, 'PAUSED', buildActor(req), {
        note: req.body?.note,
      });
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/:id/archive',
  requireCentralPermission('central.campaigns.archive'),
  validateBody(NoteBodySchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = parseUuidParam(req.params.id);
      const data = await transitionCentralCampaign(id, 'ARCHIVED', buildActor(req), {
        note: req.body?.note,
      });
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
