/**
 * GymDeck Central — Immutable Audit Logging Service
 */

import { desc, eq, and } from 'drizzle-orm';
import { CentralDatabase, getCentralDatabase, centralSchema } from '../../shared/central-database';

export interface RecordCentralAuditInput {
  actorAdminId?: string | null;
  actorEmail?: string | null;
  actorRoleKey?: string | null;
  action: string;
  resourceType: string;
  resourceId?: string | null;
  outcome?: 'SUCCESS' | 'DENIED' | 'FAILURE';
  requestId?: string | null;
  ipAddress?: string | null;
  userAgent?: string | null;
  metadata?: Record<string, unknown>;
}

/**
 * Append an immutable audit event to `central_audit_logs`.
 * Note: DB triggers enforce append-only immutability on existing rows.
 */
export async function recordCentralAuditLog(
  input: RecordCentralAuditInput,
  db: CentralDatabase = getCentralDatabase()
): Promise<void> {
  await db.insert(centralSchema.centralAuditLogs).values({
    actorAdminId: input.actorAdminId ?? null,
    actorEmail: input.actorEmail ?? null,
    actorRoleKey: input.actorRoleKey ?? null,
    action: input.action,
    resourceType: input.resourceType,
    resourceId: input.resourceId ?? null,
    outcome: input.outcome ?? 'SUCCESS',
    requestId: input.requestId ?? null,
    ipAddress: input.ipAddress ?? null,
    userAgent: input.userAgent ?? null,
    metadata: input.metadata ?? {},
  });
}

export async function listCentralAuditLogs(
  filters: {
    action?: string;
    actorAdminId?: string;
    limit?: number;
    offset?: number;
  } = {},
  db: CentralDatabase = getCentralDatabase()
) {
  const conditions = [];
  if (filters.action) {
    conditions.push(eq(centralSchema.centralAuditLogs.action, filters.action));
  }
  if (filters.actorAdminId) {
    conditions.push(eq(centralSchema.centralAuditLogs.actorAdminId, filters.actorAdminId));
  }

  const limit = Math.min(Math.max(filters.limit ?? 50, 1), 200);
  const offset = Math.max(filters.offset ?? 0, 0);

  return db
    .select()
    .from(centralSchema.centralAuditLogs)
    .where(conditions.length > 0 ? and(...conditions) : undefined)
    .orderBy(desc(centralSchema.centralAuditLogs.createdAt))
    .limit(limit)
    .offset(offset);
}
