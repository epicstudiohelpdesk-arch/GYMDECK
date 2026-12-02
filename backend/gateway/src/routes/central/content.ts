/**
 * GymDeck Central — Phase D7: Content Management Routes (`/v1/central/content`)
 */

import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { AppError } from '../../../../shared/errors';
import { validateBody, validateQuery } from '../../../../shared/validation/validateRequest';
import { centralAdminApiRateLimiter } from '../../../../shared/central-security';
import {
  CONTENT_CATEGORIES,
  CONTENT_STATUSES,
  createCentralContent,
  getCentralContentById,
  getCentralContentSummary,
  listCentralContent,
  transitionCentralContent,
  updateCentralContent,
} from '../../../../services/central';
import {
  requireCentralAuth,
  requireCentralMfa,
  requireCentralPermission,
} from '../../middleware/centralAuthMiddleware';

const router: Router = Router();
const UuidSchema = z.string().uuid();

const ContentBlockSchema = z.object({
  type: z.enum(['heading', 'paragraph', 'bullet_list', 'callout', 'link']),
  text: z.string().max(4000).optional(),
  items: z.array(z.string().max(500)).max(50).optional(),
  url: z.string().max(500).optional(),
  tone: z.enum(['info', 'warning']).optional(),
});

const CreateContentSchema = z.object({
  contentKey: z.string().min(2).max(100).regex(/^[a-zA-Z0-9_-]+$/),
  title: z.string().min(2).max(200),
  summary: z.string().max(1000).nullable().optional(),
  category: z.enum(CONTENT_CATEGORIES),
  locale: z.string().min(2).max(16).optional(),
  bodyBlocks: z.array(ContentBlockSchema).min(1).max(50),
  targetApplications: z.array(z.enum(['DESKTOP', 'OWNER_MOBILE', 'MEMBER_MOBILE'])).min(1),
  targetPlatforms: z.array(z.enum(['WINDOWS', 'MACOS', 'LINUX', 'ANDROID', 'IOS'])).min(1),
  minAppVersion: z.string().max(40).nullable().optional(),
  maxAppVersion: z.string().max(40).nullable().optional(),
  releaseTrack: z.string().max(40).nullable().optional(),
  startsAt: z.string().datetime().nullable().optional(),
  endsAt: z.string().datetime().nullable().optional(),
});

const UpdateContentSchema = CreateContentSchema.omit({ contentKey: true }).partial();

const ListContentQuerySchema = z.object({
  search: z.string().max(120).optional(),
  category: z.enum(CONTENT_CATEGORIES).optional(),
  status: z.enum(CONTENT_STATUSES).optional(),
  applicationKey: z.enum(['DESKTOP', 'OWNER_MOBILE', 'MEMBER_MOBILE']).optional(),
  platform: z.enum(['WINDOWS', 'MACOS', 'LINUX', 'ANDROID', 'IOS']).optional(),
  locale: z.string().max(16).optional(),
  fromDate: z.string().max(40).optional(),
  toDate: z.string().max(40).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
  offset: z.coerce.number().int().min(0).optional(),
});

const NoteBodySchema = z.object({ note: z.string().max(1000).optional() });
const ScheduleBodySchema = z.object({
  startsAt: z.string().datetime(),
  endsAt: z.string().datetime().optional(),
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

function parseUuid(id: string | undefined): string {
  const parsed = UuidSchema.safeParse(id);
  if (!parsed.success) {
    throw AppError.validation('Invalid content UUID parameter', {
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
  requireCentralPermission('central.content.summary.read'),
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await getCentralContentSummary();
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  '/',
  requireCentralPermission('central.content.read'),
  validateQuery(ListContentQuerySchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const q = req.query as unknown as z.infer<typeof ListContentQuerySchema>;
      const data = await listCentralContent(q);
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  '/:id',
  requireCentralPermission('central.content.read'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = parseUuid(req.params.id);
      const data = await getCentralContentById(id);
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/',
  requireCentralPermission('central.content.create'),
  validateBody(CreateContentSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await createCentralContent(req.body, buildActor(req));
      res.status(201).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

router.patch(
  '/:id',
  requireCentralPermission('central.content.update'),
  validateBody(UpdateContentSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = parseUuid(req.params.id);
      const data = await updateCentralContent(id, req.body, buildActor(req));
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/:id/submit',
  requireCentralPermission('central.content.submit'),
  validateBody(NoteBodySchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = parseUuid(req.params.id);
      const data = await transitionCentralContent(id, 'PENDING_REVIEW', buildActor(req), req.body);
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/:id/approve',
  requireCentralPermission('central.content.approve'),
  validateBody(NoteBodySchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = parseUuid(req.params.id);
      const data = await transitionCentralContent(id, 'APPROVED', buildActor(req), req.body);
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/:id/reject',
  requireCentralPermission('central.content.approve'),
  validateBody(NoteBodySchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = parseUuid(req.params.id);
      const data = await transitionCentralContent(id, 'REJECTED', buildActor(req), req.body);
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/:id/schedule',
  requireCentralPermission('central.content.publish'),
  validateBody(ScheduleBodySchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = parseUuid(req.params.id);
      const data = await transitionCentralContent(id, 'SCHEDULED', buildActor(req), req.body);
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/:id/publish',
  requireCentralPermission('central.content.publish'),
  validateBody(NoteBodySchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = parseUuid(req.params.id);
      const data = await transitionCentralContent(id, 'PUBLISHED', buildActor(req), req.body);
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/:id/pause',
  requireCentralPermission('central.content.pause'),
  validateBody(NoteBodySchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = parseUuid(req.params.id);
      const data = await transitionCentralContent(id, 'PAUSED', buildActor(req), req.body);
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/:id/archive',
  requireCentralPermission('central.content.archive'),
  validateBody(NoteBodySchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = parseUuid(req.params.id);
      const data = await transitionCentralContent(id, 'ARCHIVED', buildActor(req), req.body);
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
