/**
 * GymDeck Central — Authentication, CSRF & RBAC Express Middleware
 *
 * Strictly rejects gym-tenant JWTs and verifies live session state against
 * the dedicated `gymdeck_central` PostgreSQL database.
 */

import { Request, Response, NextFunction } from 'express';
import { eq } from 'drizzle-orm';
import { AppError } from '../../../shared/errors';
import { getCentralConfig } from '../../../shared/central-config';
import { CentralDatabase, getCentralDatabase, centralSchema } from '../../../shared/central-database';
import { constantTimeCompare, hashToken } from '../../../shared/security/crypto';
import {
  CentralAccessTokenPayload,
  CentralRoleKey,
  verifyCentralJwt,
} from '../../../shared/central-security';
import {
  CentralPermission,
  hasCentralPermission,
  resolveEffectiveCentralPermissions,
} from '../../../services/central/centralRbac';
import { recordCentralAuditLog } from '../../../services/central/centralAuditService';

export interface CentralAdminRequestContext {
  adminUserId: string;
  email: string;
  fullName: string;
  roleKey: CentralRoleKey;
  sessionId: string;
  csrfTokenHash: string;
  mfaEnabled: boolean;
  mfaVerified: boolean;
  permissions: CentralPermission[];
}

declare global {
  namespace Express {
    interface Request {
      centralAdmin?: CentralAdminRequestContext;
    }
  }
}

export function extractRequestMeta(req: Request) {
  return {
    requestId: req.id,
    ipAddress: req.ip || req.socket.remoteAddress || undefined,
    userAgent: req.get('user-agent') || undefined,
  };
}

/**
 * Factory allowing dependency-injected Central DB instance in unit/integration tests.
 */
export function createRequireCentralAuth(dbProvider: () => CentralDatabase = getCentralDatabase) {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    try {
      const authHeader = req.headers.authorization;
      if (!authHeader || !authHeader.startsWith('Bearer ')) {
        throw AppError.unauthorized('Central authentication token required');
      }

      const token = authHeader.slice('Bearer '.length).trim();
      const cfg = getCentralConfig();
      const payload = verifyCentralJwt<CentralAccessTokenPayload>(
        token,
        cfg.jwtSecret,
        'central_access'
      );

      const db = dbProvider();
      const [session] = await db
        .select()
        .from(centralSchema.centralAdminSessions)
        .where(eq(centralSchema.centralAdminSessions.id, payload.sessionId))
        .limit(1);

      if (
        !session ||
        session.adminUserId !== payload.adminUserId ||
        session.revokedAt ||
        session.expiresAt.getTime() <= Date.now()
      ) {
        throw AppError.unauthorized('Central session is expired or revoked');
      }

      const [user] = await db
        .select()
        .from(centralSchema.centralAdminUsers)
        .where(eq(centralSchema.centralAdminUsers.id, payload.adminUserId))
        .limit(1);

      if (!user || user.status !== 'ACTIVE') {
        throw AppError.forbidden('Central administrator account is inactive');
      }
      if (user.lockedUntil && user.lockedUntil.getTime() > Date.now()) {
        throw AppError.forbidden('Central administrator account is locked');
      }

      const [role] = await db
        .select()
        .from(centralSchema.centralRoles)
        .where(eq(centralSchema.centralRoles.roleKey, user.roleKey))
        .limit(1);

      const roleKey = user.roleKey as CentralRoleKey;
      const permissions = resolveEffectiveCentralPermissions(
        roleKey,
        role?.permissions ?? null,
        user.permissionOverrides
      );

      req.centralAdmin = {
        adminUserId: user.id,
        email: user.email,
        fullName: user.fullName,
        roleKey,
        sessionId: session.id,
        csrfTokenHash: session.csrfTokenHash,
        mfaEnabled: user.mfaEnabled,
        mfaVerified: Boolean(session.mfaVerifiedAt),
        permissions,
      };

      next();
    } catch (err) {
      next(err);
    }
  };
}

export const requireCentralAuth = createRequireCentralAuth();

/**
 * Enforce double-submit CSRF token validation on authenticated Central mutations.
 */
export function createRequireCentralCsrf(dbProvider: () => CentralDatabase = getCentralDatabase) {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    try {
      const ctx = req.centralAdmin;
      if (!ctx) {
        throw AppError.unauthorized('Central authentication required before CSRF check');
      }

      const headerToken = req.get('x-central-csrf-token');
      const presentedHash = headerToken ? hashToken(headerToken.trim()) : '';

      if (!headerToken || !constantTimeCompare(presentedHash, ctx.csrfTokenHash)) {
        try {
          await recordCentralAuditLog(
            {
              actorAdminId: ctx.adminUserId,
              actorEmail: ctx.email,
              actorRoleKey: ctx.roleKey,
              action: 'CENTRAL_CSRF_DENIED',
              resourceType: 'central_admin_session',
              resourceId: ctx.sessionId,
              outcome: 'DENIED',
              ...extractRequestMeta(req),
              metadata: { method: req.method, path: req.originalUrl },
            },
            dbProvider()
          );
        } catch {
          // Do not mask primary 403 CSRF rejection if audit insert fails
        }
        throw AppError.forbidden('Missing or invalid x-central-csrf-token');
      }

      next();
    } catch (err) {
      next(err);
    }
  };
}

export const requireCentralCsrf = createRequireCentralCsrf();

/**
 * Enforce granular server-side Central RBAC permissions with immutable denial audit logs.
 */
export function requireCentralPermission(
  required: CentralPermission | CentralPermission[],
  dbProvider: () => CentralDatabase = getCentralDatabase
) {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    const ctx = req.centralAdmin;
    if (!ctx) {
      next(AppError.unauthorized('Central authentication required'));
      return;
    }

    if (!hasCentralPermission(ctx.permissions, required)) {
      try {
        await recordCentralAuditLog(
          {
            actorAdminId: ctx.adminUserId,
            actorEmail: ctx.email,
            actorRoleKey: ctx.roleKey,
            action: 'CENTRAL_RBAC_PERMISSION_DENIED',
            resourceType: 'central_endpoint',
            resourceId: req.originalUrl,
            outcome: 'DENIED',
            ...extractRequestMeta(req),
            metadata: { requiredPermissions: required, method: req.method },
          },
          dbProvider()
        );
      } catch {
        // Ignore audit write error during denial
      }

      next(AppError.forbidden('Insufficient Central RBAC permissions'));
      return;
    }

    next();
  };
}

/**
 * Enforce strict role membership (e.g. `SUPER_ADMIN`).
 */
export function requireCentralRole(
  allowedRoles: CentralRoleKey[],
  dbProvider: () => CentralDatabase = getCentralDatabase
) {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    const ctx = req.centralAdmin;
    if (!ctx) {
      next(AppError.unauthorized('Central authentication required'));
      return;
    }

    if (!allowedRoles.includes(ctx.roleKey)) {
      try {
        await recordCentralAuditLog(
          {
            actorAdminId: ctx.adminUserId,
            actorEmail: ctx.email,
            actorRoleKey: ctx.roleKey,
            action: 'CENTRAL_RBAC_ROLE_DENIED',
            resourceType: 'central_endpoint',
            resourceId: req.originalUrl,
            outcome: 'DENIED',
            ...extractRequestMeta(req),
            metadata: { allowedRoles, actualRole: ctx.roleKey },
          },
          dbProvider()
        );
      } catch {
        // Ignore audit write error during denial
      }

      next(AppError.forbidden('Restricted to authorized Central roles'));
      return;
    }

    next();
  };
}

/**
 * Enforce that the authenticated administrator has enrolled and verified MFA
 * for the active session before accessing privileged Central routes.
 */
export function createRequireCentralMfa(dbProvider: () => CentralDatabase = getCentralDatabase) {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    const ctx = req.centralAdmin;
    if (!ctx) {
      next(AppError.unauthorized('Central authentication required'));
      return;
    }

    if (!ctx.mfaEnabled || !ctx.mfaVerified) {
      try {
        await recordCentralAuditLog(
          {
            actorAdminId: ctx.adminUserId,
            actorEmail: ctx.email,
            actorRoleKey: ctx.roleKey,
            action: 'CENTRAL_MFA_REQUIRED_DENIED',
            resourceType: 'central_endpoint',
            resourceId: req.originalUrl,
            outcome: 'DENIED',
            ...extractRequestMeta(req),
            metadata: { mfaEnabled: ctx.mfaEnabled, mfaVerified: ctx.mfaVerified },
          },
          dbProvider()
        );
      } catch {
        // Ignore audit write error during denial
      }

      next(
        AppError.forbidden(
          'Multi-factor authentication enrollment and verification required for this operation'
        )
      );
      return;
    }

    next();
  };
}

export const requireCentralMfa = createRequireCentralMfa();
