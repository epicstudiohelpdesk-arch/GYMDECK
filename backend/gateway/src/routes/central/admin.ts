/**
 * GymDeck Central — Company Administration, RBAC & Audit Routes (`/v1/central/admin`)
 */

import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { AppError } from '../../../../shared/errors';
import { validateBody, validateQuery } from '../../../../shared/validation/validateRequest';
import { centralAdminApiRateLimiter, CentralRoleKey } from '../../../../shared/central-security';
import {
  getCentralHealthStatus,
  listCentralAdminUsers,
  listCentralAuditLogs,
  listCentralRoles,
  provisionCentralAdminUser,
  updateCentralAdminUser,
} from '../../../../services/central';
import {
  extractRequestMeta,
  requireCentralAuth,
  requireCentralCsrf,
  requireCentralMfa,
  requireCentralPermission,
  requireCentralRole,
} from '../../middleware/centralAuthMiddleware';

const router: Router = Router();

const RoleEnum = z.enum([
  'SUPER_ADMIN',
  'ENGINEERING_ADMIN',
  'MARKETING_ADMIN',
  'CUSTOMER_OPERATIONS',
  'ANALYST',
]);

const CreateAdminUserSchema = z.object({
  email: z.string().email(),
  fullName: z.string().min(2).max(150),
  password: z.string().min(12).max(128),
  roleKey: RoleEnum,
  department: z.string().max(100).optional(),
  permissionOverrides: z.array(z.string()).optional(),
});

const UpdateAdminUserSchema = z.object({
  roleKey: RoleEnum.optional(),
  status: z.enum(['ACTIVE', 'SUSPENDED', 'LOCKED']).optional(),
  department: z.string().max(100).nullable().optional(),
  permissionOverrides: z.array(z.string()).optional(),
  revokeAllSessions: z.boolean().optional(),
});

const AuditLogQuerySchema = z.object({
  action: z.string().max(120).optional(),
  actorAdminId: z.string().uuid().optional(),
  limit: z.coerce.number().int().min(1).max(200).optional(),
  offset: z.coerce.number().int().min(0).optional(),
});

router.use((_req, res, next) => {
  res.setHeader('Cache-Control', 'no-store');
  next();
});

router.use(centralAdminApiRateLimiter);
router.use(requireCentralAuth);
router.use(requireCentralMfa);

const UuidParamSchema = z.string().uuid();

router.get(
  '/health',
  requireCentralPermission('central.overview.read'),
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const health = await getCentralHealthStatus();
      res.status(200).json({ success: true, data: health });
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  '/roles',
  requireCentralPermission('central.admin.users.read'),
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const roles = await listCentralRoles();
      res.status(200).json({ success: true, data: { roles } });
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  '/users',
  requireCentralPermission('central.admin.users.read'),
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const users = await listCentralAdminUsers();
      res.status(200).json({ success: true, data: { users } });
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/users',
  requireCentralCsrf,
  requireCentralRole(['SUPER_ADMIN']),
  requireCentralPermission('central.admin.users.manage'),
  validateBody(CreateAdminUserSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const ctx = req.centralAdmin!;
      const created = await provisionCentralAdminUser(
        {
          ...req.body,
          roleKey: req.body.roleKey as CentralRoleKey,
        },
        {
          adminUserId: ctx.adminUserId,
          email: ctx.email,
          roleKey: ctx.roleKey,
        },
        extractRequestMeta(req)
      );
      res.status(201).json({ success: true, data: { user: created } });
    } catch (err) {
      next(err);
    }
  }
);

router.patch(
  '/users/:id',
  requireCentralCsrf,
  requireCentralRole(['SUPER_ADMIN']),
  requireCentralPermission('central.admin.users.manage'),
  validateBody(UpdateAdminUserSchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const parsedId = UuidParamSchema.safeParse(req.params.id);
      if (!parsedId.success) {
        throw AppError.validation('Invalid administrator UUID parameter', {
          id: ['Must be a valid UUID'],
        });
      }

      const ctx = req.centralAdmin!;
      const updated = await updateCentralAdminUser(
        parsedId.data,
        req.body,
        {
          adminUserId: ctx.adminUserId,
          email: ctx.email,
          roleKey: ctx.roleKey,
        },
        extractRequestMeta(req)
      );
      res.status(200).json({ success: true, data: { user: updated } });
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  '/audit-logs',
  requireCentralPermission('central.audit.read'),
  validateQuery(AuditLogQuerySchema),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const logs = await listCentralAuditLogs(req.query as Record<string, never>);
      res.status(200).json({ success: true, data: { auditLogs: logs } });
    } catch (err) {
      next(err);
    }
  }
);

export default router;
