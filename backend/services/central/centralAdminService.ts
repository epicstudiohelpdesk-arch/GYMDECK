/**
 * GymDeck Central — Internal Company Administration & Health Service
 */

import { eq, asc } from 'drizzle-orm';
import { AppError } from '../../shared/errors';
import {
  CentralDatabase,
  checkCentralDatabaseHealth,
  getCentralDatabase,
  centralSchema,
} from '../../shared/central-database';
import { CentralRoleKey } from '../../shared/central-security';
import {
  createCentralAdminAccount,
  RequestMetadata,
} from './centralAuthService';
import { recordCentralAuditLog } from './centralAuditService';

export async function getCentralHealthStatus(
  db: CentralDatabase = getCentralDatabase()
): Promise<{
  service: string;
  isolationMode: 'DEDICATED_DATABASE';
  database: { connected: boolean; latencyMs: number; databaseName?: string; error?: string };
  seededRolesCount: number;
  registeredAppsCount: number;
  timestamp: string;
}> {
  const dbHealth = await checkCentralDatabaseHealth();

  let seededRolesCount = 0;
  let registeredAppsCount = 0;
  if (dbHealth.connected) {
    const roles = await db.select({ id: centralSchema.centralRoles.id }).from(centralSchema.centralRoles);
    const apps = await db
      .select({ id: centralSchema.centralApplications.id })
      .from(centralSchema.centralApplications);
    seededRolesCount = roles.length;
    registeredAppsCount = apps.length;
  }

  return {
    service: 'gymdeck-central-control-plane',
    isolationMode: 'DEDICATED_DATABASE',
    database: dbHealth,
    seededRolesCount,
    registeredAppsCount,
    timestamp: new Date().toISOString(),
  };
}

export async function listCentralRoles(db: CentralDatabase = getCentralDatabase()) {
  return db
    .select()
    .from(centralSchema.centralRoles)
    .orderBy(asc(centralSchema.centralRoles.roleKey));
}

export async function listCentralAdminUsers(db: CentralDatabase = getCentralDatabase()) {
  const rows = await db
    .select({
      id: centralSchema.centralAdminUsers.id,
      email: centralSchema.centralAdminUsers.email,
      fullName: centralSchema.centralAdminUsers.fullName,
      roleKey: centralSchema.centralAdminUsers.roleKey,
      permissionOverrides: centralSchema.centralAdminUsers.permissionOverrides,
      status: centralSchema.centralAdminUsers.status,
      department: centralSchema.centralAdminUsers.department,
      mfaEnabled: centralSchema.centralAdminUsers.mfaEnabled,
      lastLoginAt: centralSchema.centralAdminUsers.lastLoginAt,
      createdAt: centralSchema.centralAdminUsers.createdAt,
      updatedAt: centralSchema.centralAdminUsers.updatedAt,
    })
    .from(centralSchema.centralAdminUsers)
    .orderBy(asc(centralSchema.centralAdminUsers.createdAt));

  return rows;
}

export async function provisionCentralAdminUser(
  input: {
    email: string;
    fullName: string;
    password: string;
    roleKey: CentralRoleKey;
    department?: string;
    permissionOverrides?: string[];
  },
  actor: { adminUserId: string; email: string; roleKey: string },
  meta: RequestMetadata,
  db: CentralDatabase = getCentralDatabase()
) {
  const [role] = await db
    .select()
    .from(centralSchema.centralRoles)
    .where(eq(centralSchema.centralRoles.roleKey, input.roleKey))
    .limit(1);

  if (!role) {
    throw AppError.validation(`Unknown Central RBAC role: ${input.roleKey}`);
  }

  const [existing] = await db
    .select({ id: centralSchema.centralAdminUsers.id })
    .from(centralSchema.centralAdminUsers)
    .where(eq(centralSchema.centralAdminUsers.email, input.email.trim().toLowerCase()))
    .limit(1);

  if (existing) {
    throw AppError.conflict('A Central administrator with this email already exists');
  }

  const created = await createCentralAdminAccount(
    {
      ...input,
      createdByAdminId: actor.adminUserId,
    },
    db
  );

  await recordCentralAuditLog(
    {
      actorAdminId: actor.adminUserId,
      actorEmail: actor.email,
      actorRoleKey: actor.roleKey,
      action: 'CENTRAL_ADMIN_USER_CREATED',
      resourceType: 'central_admin_user',
      resourceId: created.id,
      outcome: 'SUCCESS',
      requestId: meta.requestId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      metadata: { targetEmail: created.email, roleKey: created.roleKey },
    },
    db
  );

  return created;
}

export async function updateCentralAdminUser(
  targetAdminId: string,
  input: {
    roleKey?: CentralRoleKey;
    status?: 'ACTIVE' | 'SUSPENDED' | 'LOCKED';
    department?: string | null;
    permissionOverrides?: string[];
    revokeAllSessions?: boolean;
  },
  actor: { adminUserId: string; email: string; roleKey: string },
  meta: RequestMetadata,
  db: CentralDatabase = getCentralDatabase()
) {
  const [target] = await db
    .select()
    .from(centralSchema.centralAdminUsers)
    .where(eq(centralSchema.centralAdminUsers.id, targetAdminId))
    .limit(1);

  if (!target) {
    throw AppError.notFound('Central administrator not found');
  }

  if (target.id === actor.adminUserId && input.status && input.status !== 'ACTIVE') {
    throw AppError.validation('Administrators cannot suspend or lock their own active account');
  }

  if (input.roleKey) {
    const [role] = await db
      .select()
      .from(centralSchema.centralRoles)
      .where(eq(centralSchema.centralRoles.roleKey, input.roleKey))
      .limit(1);
    if (!role) {
      throw AppError.validation(`Unknown Central RBAC role: ${input.roleKey}`);
    }
  }

  const now = new Date();
  const [updated] = await db
    .update(centralSchema.centralAdminUsers)
    .set({
      ...(input.roleKey ? { roleKey: input.roleKey } : {}),
      ...(input.status ? { status: input.status } : {}),
      ...(input.department !== undefined ? { department: input.department } : {}),
      ...(input.permissionOverrides ? { permissionOverrides: input.permissionOverrides } : {}),
      ...(input.status === 'ACTIVE' ? { failedLoginCount: 0, lockedUntil: null } : {}),
      updatedAt: now,
    })
    .where(eq(centralSchema.centralAdminUsers.id, targetAdminId))
    .returning({
      id: centralSchema.centralAdminUsers.id,
      email: centralSchema.centralAdminUsers.email,
      fullName: centralSchema.centralAdminUsers.fullName,
      roleKey: centralSchema.centralAdminUsers.roleKey,
      permissionOverrides: centralSchema.centralAdminUsers.permissionOverrides,
      status: centralSchema.centralAdminUsers.status,
      department: centralSchema.centralAdminUsers.department,
      mfaEnabled: centralSchema.centralAdminUsers.mfaEnabled,
      updatedAt: centralSchema.centralAdminUsers.updatedAt,
    });

  if (input.revokeAllSessions || (input.status && input.status !== 'ACTIVE')) {
    await db
      .update(centralSchema.centralAdminSessions)
      .set({ revokedAt: now, revokeReason: 'ADMIN_REVOCATION' })
      .where(eq(centralSchema.centralAdminSessions.adminUserId, targetAdminId));

    await db
      .update(centralSchema.centralAdminRefreshTokens)
      .set({ revokedAt: now })
      .where(eq(centralSchema.centralAdminRefreshTokens.adminUserId, targetAdminId));
  }

  await recordCentralAuditLog(
    {
      actorAdminId: actor.adminUserId,
      actorEmail: actor.email,
      actorRoleKey: actor.roleKey,
      action: 'CENTRAL_ADMIN_USER_UPDATED',
      resourceType: 'central_admin_user',
      resourceId: targetAdminId,
      outcome: 'SUCCESS',
      requestId: meta.requestId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      metadata: {
        roleKey: input.roleKey,
        status: input.status,
        sessionsRevoked: Boolean(input.revokeAllSessions || (input.status && input.status !== 'ACTIVE')),
      },
    },
    db
  );

  return updated;
}
