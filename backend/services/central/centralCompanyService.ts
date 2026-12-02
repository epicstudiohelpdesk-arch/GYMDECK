/**
 * GymDeck Central — Phase D8: Company Administration Service
 *
 * Manages internal Central administrators, roles, active sessions, and
 * immutable audit logs with strict final-SUPER_ADMIN and self-escalation guards.
 */

import * as crypto from 'crypto';
import { and, desc, eq, ilike, isNull, or, sql } from 'drizzle-orm';
import { AppError } from '../../shared/errors';
import { getCentralDatabase } from '../../shared/central-database';
import {
  centralAdminSessions,
  centralAdminUsers,
  centralAuditLogs,
  centralRoles,
} from '../../shared/central-database/schema';
import { CentralRoleKey } from '../../shared/central-security';
import { recordCentralAuditLog } from './centralAuditService';

export interface CompanyActor {
  adminUserId: string;
  email: string;
  roleKey: string;
  requestId?: string | null;
  ipAddress?: string | null;
}

export async function listCompanyAdmins(filter: {
  search?: string;
  roleKey?: string;
  status?: string;
  limit?: number;
  offset?: number;
} = {}) {
  const db = getCentralDatabase();
  const limit = Math.min(Math.max(filter.limit ?? 25, 1), 100);
  const offset = Math.max(filter.offset ?? 0, 0);

  const conditions = [];
  if (filter.roleKey) conditions.push(eq(centralAdminUsers.roleKey, filter.roleKey));
  if (filter.status) conditions.push(eq(centralAdminUsers.status, filter.status));
  if (filter.search) {
    const q = `%${filter.search.trim()}%`;
    conditions.push(
      or(ilike(centralAdminUsers.email, q), ilike(centralAdminUsers.fullName, q))!
    );
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  const [countRow] = await db
    .select({ total: sql<number>`count(*)::int` })
    .from(centralAdminUsers)
    .where(whereClause);

  const items = await db
    .select({
      id: centralAdminUsers.id,
      email: centralAdminUsers.email,
      fullName: centralAdminUsers.fullName,
      roleKey: centralAdminUsers.roleKey,
      status: centralAdminUsers.status,
      mfaEnabled: centralAdminUsers.mfaEnabled,
      lastLoginAt: centralAdminUsers.lastLoginAt,
      createdAt: centralAdminUsers.createdAt,
      updatedAt: centralAdminUsers.updatedAt,
    })
    .from(centralAdminUsers)
    .where(whereClause)
    .orderBy(desc(centralAdminUsers.createdAt))
    .limit(limit)
    .offset(offset);

  return { items, pagination: { total: countRow?.total ?? 0, limit, offset } };
}

export async function getCompanyAdminById(adminId: string) {
  const db = getCentralDatabase();
  const [admin] = await db
    .select({
      id: centralAdminUsers.id,
      email: centralAdminUsers.email,
      fullName: centralAdminUsers.fullName,
      roleKey: centralAdminUsers.roleKey,
      status: centralAdminUsers.status,
      mfaEnabled: centralAdminUsers.mfaEnabled,
      lastLoginAt: centralAdminUsers.lastLoginAt,
      createdAt: centralAdminUsers.createdAt,
      updatedAt: centralAdminUsers.updatedAt,
    })
    .from(centralAdminUsers)
    .where(eq(centralAdminUsers.id, adminId))
    .limit(1);

  if (!admin) {
    throw AppError.notFound('Central administrator not found');
  }

  const auditHistory = await db
    .select()
    .from(centralAuditLogs)
    .where(
      or(
        eq(centralAuditLogs.actorAdminId, adminId),
        eq(centralAuditLogs.resourceId, adminId)
      )!
    )
    .orderBy(desc(centralAuditLogs.createdAt))
    .limit(25);

  return { ...admin, auditHistory };
}

export async function inviteCompanyAdmin(
  input: { email: string; fullName: string; roleKey: CentralRoleKey },
  actor: CompanyActor
) {
  const db = getCentralDatabase();
  const normalizedEmail = input.email.trim().toLowerCase();

  const [existing] = await db
    .select({ id: centralAdminUsers.id })
    .from(centralAdminUsers)
    .where(eq(centralAdminUsers.email, normalizedEmail))
    .limit(1);

  if (existing) {
    throw AppError.conflict('Administrator account already exists');
  }

  // Provision a non-usable random placeholder hash until onboarding sets a real password
  const placeholderHash = `INVITE_PENDING:${crypto.randomBytes(32).toString('hex')}`;

  const [created] = await db
    .insert(centralAdminUsers)
    .values({
      email: normalizedEmail,
      fullName: input.fullName.trim(),
      passwordHash: placeholderHash,
      roleKey: input.roleKey,
      status: 'INVITED',
      mfaEnabled: false,
    })
    .returning({
      id: centralAdminUsers.id,
      email: centralAdminUsers.email,
      fullName: centralAdminUsers.fullName,
      roleKey: centralAdminUsers.roleKey,
      status: centralAdminUsers.status,
      mfaEnabled: centralAdminUsers.mfaEnabled,
      createdAt: centralAdminUsers.createdAt,
    });

  await recordCentralAuditLog({
    actorAdminId: actor.adminUserId,
    actorEmail: actor.email,
    actorRoleKey: actor.roleKey,
    action: 'CENTRAL_ADMIN_INVITED',
    resourceType: 'CENTRAL_ADMIN_USER',
    resourceId: created!.id,
    outcome: 'SUCCESS',
    requestId: actor.requestId ?? null,
    ipAddress: actor.ipAddress ?? null,
    metadata: {
      roleKey: input.roleKey,
      emailDeliveryStatus: 'NOT_CONFIGURED_MANUAL_ONBOARDING',
    },
  });

  return {
    ...created!,
    emailDeliveryStatus: 'NOT_CONFIGURED_MANUAL_ONBOARDING',
  };
}

async function assertNotFinalSuperAdmin(
  tx: Parameters<Parameters<ReturnType<typeof getCentralDatabase>['transaction']>[0]>[0],
  targetAdminId: string
) {
  // Transaction-scoped advisory lock serializes concurrent SUPER_ADMIN demotions/suspensions
  await tx.execute(sql`SELECT pg_advisory_xact_lock(918273645)`);
  const [countRow] = await tx
    .select({ count: sql<number>`count(*)::int` })
    .from(centralAdminUsers)
    .where(
      and(
        eq(centralAdminUsers.roleKey, 'SUPER_ADMIN'),
        eq(centralAdminUsers.status, 'ACTIVE'),
        sql`${centralAdminUsers.id} != ${targetAdminId}`
      )
    );
  if ((countRow?.count ?? 0) === 0) {
    throw AppError.conflict('Cannot remove or suspend the final active SUPER_ADMIN');
  }
}

export async function updateCompanyAdminRole(
  targetAdminId: string,
  newRoleKey: CentralRoleKey,
  actor: CompanyActor
) {
  if (targetAdminId === actor.adminUserId) {
    throw AppError.forbidden('Administrators cannot modify their own role');
  }

  const db = getCentralDatabase();
  const updated = await db.transaction(async (tx) => {
    const [target] = await tx
      .select()
      .from(centralAdminUsers)
      .where(eq(centralAdminUsers.id, targetAdminId))
      .limit(1);

    if (!target) {
      throw AppError.notFound('Central administrator not found');
    }

    if (target.roleKey === 'SUPER_ADMIN' && newRoleKey !== 'SUPER_ADMIN') {
      await assertNotFinalSuperAdmin(tx, targetAdminId);
    }

    const [row] = await tx
      .update(centralAdminUsers)
      .set({ roleKey: newRoleKey, updatedAt: new Date() })
      .where(eq(centralAdminUsers.id, targetAdminId))
      .returning({
        id: centralAdminUsers.id,
        email: centralAdminUsers.email,
        fullName: centralAdminUsers.fullName,
        roleKey: centralAdminUsers.roleKey,
        status: centralAdminUsers.status,
      });

    // Invalidate active sessions after role change
    await tx
      .update(centralAdminSessions)
      .set({ revokedAt: new Date(), revokeReason: 'ROLE_CHANGED' })
      .where(
        and(
          eq(centralAdminSessions.adminUserId, targetAdminId),
          isNull(centralAdminSessions.revokedAt)
        )
      );

    return { row: row!, previousRole: target.roleKey };
  });

  await recordCentralAuditLog({
    actorAdminId: actor.adminUserId,
    actorEmail: actor.email,
    actorRoleKey: actor.roleKey,
    action: 'CENTRAL_ADMIN_ROLE_UPDATED',
    resourceType: 'CENTRAL_ADMIN_USER',
    resourceId: targetAdminId,
    outcome: 'SUCCESS',
    requestId: actor.requestId ?? null,
    ipAddress: actor.ipAddress ?? null,
    metadata: { fromRole: updated.previousRole, toRole: newRoleKey },
  });

  return updated.row;
}

export async function setCompanyAdminStatus(
  targetAdminId: string,
  action: 'SUSPEND' | 'REACTIVATE',
  actor: CompanyActor
) {
  if (targetAdminId === actor.adminUserId && action === 'SUSPEND') {
    throw AppError.forbidden('Administrators cannot suspend themselves');
  }

  const db = getCentralDatabase();
  const nextStatus = action === 'SUSPEND' ? 'SUSPENDED' : 'ACTIVE';

  const row = await db.transaction(async (tx) => {
    const [target] = await tx
      .select()
      .from(centralAdminUsers)
      .where(eq(centralAdminUsers.id, targetAdminId))
      .limit(1);

    if (!target) {
      throw AppError.notFound('Central administrator not found');
    }

    if (action === 'SUSPEND' && target.roleKey === 'SUPER_ADMIN') {
      await assertNotFinalSuperAdmin(tx, targetAdminId);
    }

    const [updated] = await tx
      .update(centralAdminUsers)
      .set({ status: nextStatus, updatedAt: new Date() })
      .where(eq(centralAdminUsers.id, targetAdminId))
      .returning({
        id: centralAdminUsers.id,
        email: centralAdminUsers.email,
        fullName: centralAdminUsers.fullName,
        roleKey: centralAdminUsers.roleKey,
        status: centralAdminUsers.status,
      });

    if (action === 'SUSPEND') {
      await tx
        .update(centralAdminSessions)
        .set({ revokedAt: new Date(), revokeReason: 'ADMIN_SUSPENDED' })
        .where(
          and(
            eq(centralAdminSessions.adminUserId, targetAdminId),
            isNull(centralAdminSessions.revokedAt)
          )
        );
    }

    return updated!;
  });

  await recordCentralAuditLog({
    actorAdminId: actor.adminUserId,
    actorEmail: actor.email,
    actorRoleKey: actor.roleKey,
    action: action === 'SUSPEND' ? 'CENTRAL_ADMIN_SUSPENDED' : 'CENTRAL_ADMIN_REACTIVATED',
    resourceType: 'CENTRAL_ADMIN_USER',
    resourceId: targetAdminId,
    outcome: 'SUCCESS',
    requestId: actor.requestId ?? null,
    ipAddress: actor.ipAddress ?? null,
  });

  return row;
}

export async function listCompanyRoles() {
  const db = getCentralDatabase();
  return db.select().from(centralRoles).orderBy(centralRoles.roleKey);
}

export async function listCompanySessions(limit = 50) {
  const db = getCentralDatabase();
  return db
    .select({
      id: centralAdminSessions.id,
      adminUserId: centralAdminSessions.adminUserId,
      adminEmail: centralAdminUsers.email,
      adminRoleKey: centralAdminUsers.roleKey,
      mfaVerifiedAt: centralAdminSessions.mfaVerifiedAt,
      expiresAt: centralAdminSessions.expiresAt,
      lastSeenAt: centralAdminSessions.lastSeenAt,
      revokedAt: centralAdminSessions.revokedAt,
      revokeReason: centralAdminSessions.revokeReason,
      createdAt: centralAdminSessions.createdAt,
    })
    .from(centralAdminSessions)
    .innerJoin(centralAdminUsers, eq(centralAdminSessions.adminUserId, centralAdminUsers.id))
    .orderBy(desc(centralAdminSessions.createdAt))
    .limit(limit);
}

export async function revokeCompanySession(sessionId: string, actor: CompanyActor) {
  const db = getCentralDatabase();
  const [updated] = await db
    .update(centralAdminSessions)
    .set({ revokedAt: new Date(), revokeReason: 'ADMIN_REVOKED' })
    .where(eq(centralAdminSessions.id, sessionId))
    .returning({
      id: centralAdminSessions.id,
      adminUserId: centralAdminSessions.adminUserId,
      revokedAt: centralAdminSessions.revokedAt,
    });

  if (!updated) {
    throw AppError.notFound('Session not found');
  }

  await recordCentralAuditLog({
    actorAdminId: actor.adminUserId,
    actorEmail: actor.email,
    actorRoleKey: actor.roleKey,
    action: 'CENTRAL_SESSION_REVOKED',
    resourceType: 'CENTRAL_ADMIN_SESSION',
    resourceId: sessionId,
    outcome: 'SUCCESS',
    requestId: actor.requestId ?? null,
    ipAddress: actor.ipAddress ?? null,
  });

  return updated;
}

export async function listCompanyAuditLogs(limit = 50) {
  const db = getCentralDatabase();
  return db
    .select()
    .from(centralAuditLogs)
    .orderBy(desc(centralAuditLogs.createdAt))
    .limit(Math.min(Math.max(limit, 1), 100));
}
