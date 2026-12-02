/**
 * GymDeck Central — Phase D8: Company Administration Routes (`/v1/central/company`)
 */

import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { AppError } from '../../../../shared/errors';
import { validateBody, validateQuery } from '../../../../shared/validation/validateRequest';
import { centralAdminApiRateLimiter } from '../../../../shared/central-security';
import {
  getCompanyAdminById,
  inviteCompanyAdmin,
  listCompanyAdmins,
  listCompanyAuditLogs,
  listCompanyRoles,
  listCompanySessions,
  revokeCompanySession,
  setCompanyAdminStatus,
  updateCompanyAdminRole,
} from '../../../../services/central';
import {
  requireCentralAuth,
  requireCentralMfa,
  requireCentralPermission,
} from '../../middleware/centralAuthMiddleware';

const router: Router = Router();
const UuidSchema = z.string().uuid();
const RoleKeySchema = z.enum([
  'SUPER_ADMIN',
  'ENGINEERING_ADMIN',
  'MARKETING_ADMIN',
  'CUSTOMER_OPERATIONS',
  'ANALYST',
]);

const ListAdminsQuerySchema = z.object({
  search: z.string().max(120).optional(),
  roleKey: RoleKeySchema.optional(),
  status: z.enum(['ACTIVE', 'INVITED', 'SUSPENDED']).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
  offset: z.coerce.number().int().min(0).optional(),
});

const InviteAdminSchema = z.object({
  email: z.string().email().max(255),
  fullName: z.string().min(2).max(120),
  roleKey: RoleKeySchema,
});

const UpdateRoleSchema = z.object({ roleKey: RoleKeySchema });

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
    throw AppError.validation('Invalid UUID parameter', { id: ['Must be a valid UUID'] });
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
  '/admins',
  requireCentralPermission('central.company.admins.read'),
  validateQuery(ListAdminsQuerySchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const q = req.query as unknown as z.infer<typeof ListAdminsQuerySchema>;
      const data = await listCompanyAdmins(q);
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  '/admins/:id',
  requireCentralPermission('central.company.admins.read'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = parseUuid(req.params.id);
      const data = await getCompanyAdminById(id);
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/admins/invite',
  requireCentralPermission('central.company.admins.invite'),
  validateBody(InviteAdminSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await inviteCompanyAdmin(req.body, buildActor(req));
      res.status(201).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

router.patch(
  '/admins/:id/role',
  requireCentralPermission('central.company.admins.update'),
  validateBody(UpdateRoleSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = parseUuid(req.params.id);
      const data = await updateCompanyAdminRole(id, req.body.roleKey, buildActor(req));
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/admins/:id/suspend',
  requireCentralPermission('central.company.admins.suspend'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = parseUuid(req.params.id);
      const data = await setCompanyAdminStatus(id, 'SUSPEND', buildActor(req));
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/admins/:id/reactivate',
  requireCentralPermission('central.company.admins.suspend'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = parseUuid(req.params.id);
      const data = await setCompanyAdminStatus(id, 'REACTIVATE', buildActor(req));
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  '/roles',
  requireCentralPermission('central.company.roles.read'),
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await listCompanyRoles();
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  '/sessions',
  requireCentralPermission('central.company.sessions.read'),
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await listCompanySessions();
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/sessions/:id/revoke',
  requireCentralPermission('central.company.sessions.revoke'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const id = parseUuid(req.params.id);
      const data = await revokeCompanySession(id, buildActor(req));
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  '/audit',
  requireCentralPermission('central.company.audit.read'),
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const data = await listCompanyAuditLogs();
      res.status(200).json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
