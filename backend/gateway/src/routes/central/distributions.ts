/**
 * GymDeck Central — Phase D6: Distribution Centre & Secure Manifest Routes (`/v1/central/distributions`)
 */

import * as crypto from 'crypto';
import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { AppError } from '../../../../shared/errors';
import { validateBody, validateQuery } from '../../../../shared/validation/validateRequest';
import {
  centralAdminApiRateLimiter,
  centralPromoRateLimiter,
} from '../../../../shared/central-security';
import {
  createCentralDistribution,
  DISTRIBUTION_EVENT_TYPES,
  DISTRIBUTION_STATUSES,
  enrollWithSingleUseToken,
  generateSignedManifestForInstallation,
  getCentralDistributionById,
  getCentralDistributionsSummary,
  issueInstallationEnrollmentToken,
  listCentralDistributions,
  listPublicSigningKeys,
  recordDistributionAcknowledgementEvents,
  registerPublicSigningKey,
  revokePublicSigningKey,
  transitionCentralDistribution,
  verifyInstallationPossession,
} from '../../../../services/central';
import {
  requireCentralAuth,
  requireCentralMfa,
  requireCentralPermission,
} from '../../middleware/centralAuthMiddleware';

const router: Router = Router();
const UuidSchema = z.string().uuid();
const AppKeySchema = z.enum(['DESKTOP', 'OWNER_MOBILE', 'MEMBER_MOBILE']);
const PlatformSchema = z.enum(['WINDOWS', 'MACOS', 'LINUX', 'ANDROID', 'IOS']);

const ManifestQuerySchema = z.object({
  installationId: z.string().min(4).max(128),
  applicationKey: AppKeySchema,
  platform: PlatformSchema,
  appVersion: z.string().min(1).max(40),
  releaseTrack: z.string().max(40).optional(),
});

const EventsBodySchema = z.object({
  installationId: z.string().min(4).max(128),
  events: z
    .array(
      z.object({
        eventId: z.string().min(8).max(128),
        campaignId: z.string().uuid(),
        applicationKey: AppKeySchema,
        placementKey: z.string().min(1).max(80),
        platform: PlatformSchema,
        appVersion: z.string().min(1).max(40),
        eventType: z.enum(DISTRIBUTION_EVENT_TYPES),
        occurredAt: z.string().datetime(),
      })
    )
    .min(1)
    .max(100),
});

const CreateDistributionSchema = z.object({
  campaignId: z.string().uuid(),
  applicationKey: AppKeySchema,
  placementKey: z.string().min(1).max(80).optional(),
  platforms: z.array(PlatformSchema).min(1),
  minAppVersion: z.string().max(40).nullable().optional(),
  maxAppVersion: z.string().max(40).nullable().optional(),
  releaseTrack: z.string().max(40).nullable().optional(),
  environment: z.enum(['PRODUCTION', 'TEST']).optional(),
  startsAt: z.string().datetime().nullable().optional(),
  endsAt: z.string().datetime().nullable().optional(),
});

const ListDistributionsQuerySchema = z.object({
  search: z.string().max(120).optional(),
  campaignId: z.string().uuid().optional(),
  applicationKey: AppKeySchema.optional(),
  platform: PlatformSchema.optional(),
  releaseTrack: z.string().max(40).optional(),
  status: z.enum(DISTRIBUTION_STATUSES).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
  offset: z.coerce.number().int().min(0).optional(),
});

const NoteBodySchema = z.object({ note: z.string().max(1000).optional() });
const ScheduleBodySchema = z.object({
  startsAt: z.string().datetime(),
  endsAt: z.string().datetime().optional(),
  note: z.string().max(1000).optional(),
});
const RegisterKeySchema = z.object({
  kid: z.string().min(3).max(64),
  publicKeyPem: z.string().min(32).max(2000),
  validUntil: z.string().datetime().nullable().optional(),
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
    throw AppError.validation('Invalid distribution UUID parameter', {
      id: ['Must be a valid UUID'],
    });
  }
  return parsed.data;
}

// Public-client installation-authenticated endpoints (Ed25519 signed manifest & acknowledgements)
const EnrollBodySchema = z.object({
  installationId: z.string().min(4).max(128),
  credentialKid: z.string().min(2).max(64),
  publicKeyPem: z.string().min(32).max(2000),
  enrollmentToken: z.string().min(16).max(256),
});

router.post(
  '/enroll',
  centralPromoRateLimiter,
  validateBody(EnrollBodySchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const cred = await enrollWithSingleUseToken(req.body);
      res.setHeader('Cache-Control', 'no-store');
      res.status(201).json({
        success: true,
        data: {
          installationId: cred.installationId,
          credentialKid: cred.credentialKid,
          status: cred.status,
          enrolledAt: cred.enrolledAt,
        },
      });
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  '/keys/public',
  centralPromoRateLimiter,
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const keys = await listPublicSigningKeys();
      res.setHeader('Cache-Control', 'no-store');
      res.status(200).json({
        success: true,
        data: keys.filter((k) => k.status !== 'REVOKED'),
      });
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  '/manifest',
  centralPromoRateLimiter,
  validateQuery(ManifestQuerySchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const q = req.query as unknown as z.infer<typeof ManifestQuerySchema>;
      const canonicalQuery = Object.keys(req.query)
        .sort()
        .map((k) => `${encodeURIComponent(k)}=${encodeURIComponent(String(req.query[k]))}`)
        .join('&');
      const auth = await verifyInstallationPossession({
        authVersion: req.header('x-central-auth-version') ?? undefined,
        method: req.method,
        path: req.baseUrl + req.path,
        canonicalQuery,
        contentSha256: req.header('x-central-content-sha256') ?? undefined,
        installationId: req.header('x-central-installation-id') ?? undefined,
        kid: req.header('x-central-installation-kid') ?? undefined,
        timestamp: req.header('x-central-timestamp') ?? undefined,
        nonce: req.header('x-central-nonce') ?? undefined,
        signature: req.header('x-central-signature') ?? undefined,
      });
      if (auth.installationId !== q.installationId) {
        throw AppError.forbidden('Authenticated installation does not match query installationId');
      }
      const envelope = await generateSignedManifestForInstallation(q);
      res.setHeader('Cache-Control', 'no-store');
      res.status(200).json({ success: true, data: envelope });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/events',
  centralPromoRateLimiter,
  validateBody(EventsBodySchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const bodyDigest = crypto
        .createHash('sha256')
        .update(JSON.stringify(req.body))
        .digest('hex');
      const authVersion = req.header('x-central-auth-version') ?? undefined;
      const headerDigest = req.header('x-central-content-sha256') ?? undefined;
      if (authVersion === 'v2' && headerDigest !== bodyDigest) {
        throw AppError.unauthorized('Request body SHA-256 digest mismatch');
      }
      const auth = await verifyInstallationPossession({
        authVersion,
        method: req.method,
        path: req.baseUrl + req.path,
        canonicalQuery: '',
        contentSha256: headerDigest,
        installationId: req.header('x-central-installation-id') ?? undefined,
        kid: req.header('x-central-installation-kid') ?? undefined,
        timestamp: req.header('x-central-timestamp') ?? undefined,
        nonce: req.header('x-central-nonce') ?? undefined,
        signature: req.header('x-central-signature') ?? undefined,
      });
      if (auth.installationId !== req.body.installationId) {
        throw AppError.forbidden('Cross-installation event submission rejected');
      }
      const result = await recordDistributionAcknowledgementEvents(
        auth.installationId,
        req.body.events
      );
      res.setHeader('Cache-Control', 'no-store');
      res.status(202).json({ success: true, data: result });
    } catch (err) {
      next(err);
    }
  }
);

// Admin-authenticated Distribution Centre routes
router.use((_req, res, next) => {
  res.setHeader('Cache-Control', 'no-store');
  next();
});
router.use(centralAdminApiRateLimiter);
router.use(requireCentralAuth);
router.use(requireCentralMfa);

router.post(
  '/enroll-tokens',
  requireCentralPermission('central.distributions.activate'),
  validateBody(
    z.object({
      installationId: z.string().min(4).max(128),
      credentialKid: z.string().min(2).max(64),
      publicKeySha256: z.string().length(64),
      ttlSeconds: z.number().int().min(60).max(3600).optional(),
    })
  ),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await issueInstallationEnrollmentToken(req.body, buildActor(req));
      res.status(201).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  '/summary',
  requireCentralPermission('central.distributions.summary.read'),
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await getCentralDistributionsSummary();
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  '/keys',
  requireCentralPermission('central.distributions.keys.read'),
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await listPublicSigningKeys();
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/keys',
  requireCentralPermission('central.distributions.revoke'),
  validateBody(RegisterKeySchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await registerPublicSigningKey(req.body, buildActor(req));
      res.status(201).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/keys/:kid/revoke',
  requireCentralPermission('central.distributions.revoke'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await revokePublicSigningKey(String(req.params.kid), buildActor(req));
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  '/',
  requireCentralPermission('central.distributions.read'),
  validateQuery(ListDistributionsQuerySchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const q = req.query as unknown as z.infer<typeof ListDistributionsQuerySchema>;
      const data = await listCentralDistributions(q);
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  '/:id',
  requireCentralPermission('central.distributions.read'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = parseUuid(req.params.id);
      const data = await getCentralDistributionById(id);
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/',
  requireCentralPermission('central.distributions.create'),
  validateBody(CreateDistributionSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await createCentralDistribution(req.body, buildActor(req));
      res.status(201).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/:id/schedule',
  requireCentralPermission('central.distributions.schedule'),
  validateBody(ScheduleBodySchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = parseUuid(req.params.id);
      const data = await transitionCentralDistribution(id, 'SCHEDULED', buildActor(req), req.body);
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/:id/activate',
  requireCentralPermission('central.distributions.activate'),
  validateBody(NoteBodySchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = parseUuid(req.params.id);
      const data = await transitionCentralDistribution(id, 'ACTIVE', buildActor(req), req.body);
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/:id/pause',
  requireCentralPermission('central.distributions.pause'),
  validateBody(NoteBodySchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = parseUuid(req.params.id);
      const data = await transitionCentralDistribution(id, 'PAUSED', buildActor(req), req.body);
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/:id/revoke',
  requireCentralPermission('central.distributions.revoke'),
  validateBody(NoteBodySchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = parseUuid(req.params.id);
      const data = await transitionCentralDistribution(id, 'REVOKED', buildActor(req), req.body);
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
