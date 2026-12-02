/**
 * GymDeck Central — Application & Store Release Registry Routes (`/v1/central/applications`)
 */

import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { AppError } from '../../../../shared/errors';
import { validateBody, validateQuery } from '../../../../shared/validation/validateRequest';
import { centralAdminApiRateLimiter } from '../../../../shared/central-security';
import {
  CentralApplicationKey,
  createApplicationRelease,
  listCentralApplicationsWithReleases,
  listReleasesForApplication,
  updateApplicationReleaseStage,
} from '../../../../services/central';
import {
  extractRequestMeta,
  requireCentralAuth,
  requireCentralCsrf,
  requireCentralMfa,
  requireCentralPermission,
} from '../../middleware/centralAuthMiddleware';

const router: Router = Router();

const AppKeySchema = z.enum(['DESKTOP', 'OWNER_MOBILE', 'MEMBER_MOBILE']);
const TrackSchema = z.enum(['DEV', 'INTERNAL', 'CLOSED_TEST', 'PRODUCTION']);
const PlatformSchema = z.enum(['WINDOWS', 'MACOS', 'LINUX', 'ANDROID', 'IOS']);
const StageSchema = z.enum([
  'IN_DEVELOPMENT',
  'INTERNAL_TESTING',
  'CLOSED_TEST',
  'READY_FOR_SUBMISSION',
  'SUBMITTED',
  'UNDER_REVIEW',
  'APPROVED',
  'PUBLISHED',
  'HALTED',
]);

const ListReleasesQuerySchema = z.object({
  releaseTrack: TrackSchema.optional(),
  platform: PlatformSchema.optional(),
});

const CreateReleaseSchema = z.object({
  distributionChannel: z.enum(['MICROSOFT_STORE', 'GOOGLE_PLAY', 'DIRECT_MSI', 'APK_SIDELOAD']),
  releaseTrack: TrackSchema,
  platform: PlatformSchema,
  version: z.string().min(1).max(40),
  buildNumber: z.coerce.number().int().min(1),
  lifecycleStage: StageSchema.optional(),
  storeSubmissionRef: z.string().max(120).optional(),
  artifactSha256: z.string().length(64).optional(),
  releaseNotes: z.string().max(4000).optional(),
  rolloutPercentage: z.coerce.number().int().min(0).max(100).optional(),
  isMandatoryUpdate: z.boolean().optional(),
});

const UpdateReleaseStageSchema = z.object({
  lifecycleStage: StageSchema,
  storeSubmissionRef: z.string().max(120).optional(),
  rolloutPercentage: z.coerce.number().int().min(0).max(100).optional(),
  releaseNotes: z.string().max(4000).optional(),
});

function parseAppKey(raw: string | undefined): CentralApplicationKey {
  const parsed = AppKeySchema.safeParse(raw);
  if (!parsed.success) {
    throw AppError.validation(`Invalid applicationKey: ${raw ?? ''}`);
  }
  return parsed.data;
}

const UuidParamSchema = z.string().uuid();

router.use((_req, res, next) => {
  res.setHeader('Cache-Control', 'no-store');
  next();
});

router.use(centralAdminApiRateLimiter);
router.use(requireCentralAuth);
router.use(requireCentralMfa);

router.get(
  '/',
  requireCentralPermission('central.releases.read'),
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const applications = await listCentralApplicationsWithReleases();
      res.status(200).json({ success: true, data: { applications } });
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  '/:appKey/releases',
  requireCentralPermission('central.releases.read'),
  validateQuery(ListReleasesQuerySchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const appKey = parseAppKey(req.params.appKey);
      const data = await listReleasesForApplication(appKey, req.query as Record<string, string>);
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/:appKey/releases',
  requireCentralCsrf,
  requireCentralPermission('central.releases.manage'),
  validateBody(CreateReleaseSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const appKey = parseAppKey(req.params.appKey);
      const ctx = req.centralAdmin!;
      const release = await createApplicationRelease(
        {
          applicationKey: appKey,
          ...req.body,
        },
        {
          adminUserId: ctx.adminUserId,
          email: ctx.email,
          roleKey: ctx.roleKey,
        },
        extractRequestMeta(req)
      );
      res.status(201).json({ success: true, data: { release } });
    } catch (err) {
      next(err);
    }
  }
);

router.patch(
  '/:appKey/releases/:releaseId',
  requireCentralCsrf,
  requireCentralPermission('central.releases.manage'),
  validateBody(UpdateReleaseStageSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const appKey = parseAppKey(req.params.appKey);
      const parsedReleaseId = UuidParamSchema.safeParse(req.params.releaseId);
      if (!parsedReleaseId.success) {
        throw AppError.validation('Invalid release UUID parameter', {
          releaseId: ['Must be a valid UUID'],
        });
      }

      const ctx = req.centralAdmin!;
      const release = await updateApplicationReleaseStage(
        {
          applicationKey: appKey,
          releaseId: parsedReleaseId.data,
          ...req.body,
        },
        {
          adminUserId: ctx.adminUserId,
          email: ctx.email,
          roleKey: ctx.roleKey,
        },
        extractRequestMeta(req)
      );
      res.status(200).json({ success: true, data: { release } });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
