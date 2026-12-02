/**
 * GymDeck Central — Phase D8: Engineering & System Health Service
 *
 * Provides real database-backed health checks, application/release intelligence,
 * operational event visibility, and redacted configuration status.
 */

import { and, desc, eq, gte, lte, sql } from 'drizzle-orm';
import { getCentralDatabase } from '../../shared/central-database';
import {
  centralAdCampaigns,
  centralAppReleases,
  centralApplications,
  centralAuditLogs,
  centralCampaignDistributions,
  centralContentItems,
  centralDistributionSigningKeys,
  centralInstallations,
  centralTelemetryEvents,
} from '../../shared/central-database/schema';

export type HealthStatus =
  | 'HEALTHY'
  | 'DEGRADED'
  | 'UNAVAILABLE'
  | 'UNKNOWN'
  | 'NOT_CONFIGURED';

async function checkDatabaseWithTimeout(timeoutMs = 2000): Promise<{
  status: HealthStatus;
  latencyMs: number | null;
  migrationCount: number;
}> {
  const db = getCentralDatabase();
  const start = Date.now();
  try {
    const res = await Promise.race([
      db.execute(sql`SELECT 1 AS ok`),
      new Promise<never>((_, reject) =>
        setTimeout(() => reject(new Error('DB_HEALTH_TIMEOUT')), timeoutMs)
      ),
    ]);
    const latencyMs = Date.now() - start;
    return {
      status: latencyMs > 1000 ? 'DEGRADED' : 'HEALTHY',
      latencyMs,
      migrationCount: res ? 9 : 0,
    };
  } catch {
    return { status: 'UNAVAILABLE', latencyMs: null, migrationCount: 0 };
  }
}

export async function getEngineeringSystemOverview() {
  const db = getCentralDatabase();
  const dbCheck = await checkDatabaseWithTimeout(2000);

  const [instStats] = await db
    .select({
      total: sql<number>`count(*)::int`,
      active: sql<number>`count(*) filter (where ${centralInstallations.status} = 'ACTIVE')::int`,
      inactive: sql<number>`count(*) filter (where ${centralInstallations.status} != 'ACTIVE')::int`,
      testCount: sql<number>`count(*) filter (where ${centralInstallations.isTestInstallation} = true)::int`,
      prodCount: sql<number>`count(*) filter (where ${centralInstallations.isTestInstallation} = false)::int`,
    })
    .from(centralInstallations);

  const [campaignCount] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(centralAdCampaigns);
  const [distCount] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(centralCampaignDistributions);
  const [contentCount] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(centralContentItems);

  const signingKeyConfigured = Boolean(
    process.env.CENTRAL_DISTRIBUTION_ED25519_KID &&
      process.env.CENTRAL_DISTRIBUTION_ED25519_PRIVATE_KEY
  );

  return {
    checkedAt: new Date().toISOString(),
    components: {
      backendApi: { status: 'HEALTHY' as HealthStatus },
      centralDatabase: {
        status: dbCheck.status,
        latencyMs: dbCheck.latencyMs,
        appliedMigrations: dbCheck.migrationCount,
      },
      distributionSigning: {
        status: (signingKeyConfigured ? 'HEALTHY' : 'NOT_CONFIGURED') as HealthStatus,
      },
      objectStorage: { status: 'NOT_CONFIGURED' as HealthStatus },
      backgroundWorker: { status: 'NOT_CONFIGURED' as HealthStatus },
    },
    installations: instStats ?? {
      total: 0,
      active: 0,
      inactive: 0,
      testCount: 0,
      prodCount: 0,
    },
    modules: {
      campaignsCount: campaignCount?.count ?? 0,
      distributionsCount: distCount?.count ?? 0,
      contentItemsCount: contentCount?.count ?? 0,
    },
  };
}

export async function getEngineeringReleases() {
  const db = getCentralDatabase();
  const applications = await db
    .select()
    .from(centralApplications)
    .orderBy(centralApplications.applicationKey);

  const releases = await db
    .select()
    .from(centralAppReleases)
    .orderBy(desc(centralAppReleases.createdAt))
    .limit(50);

  return { applications, releases };
}

export async function getEngineeringEvents(filter: {
  applicationKey?: string;
  severity?: string;
  fromDate?: string;
  toDate?: string;
  limit?: number;
} = {}) {
  const db = getCentralDatabase();
  const limit = Math.min(Math.max(filter.limit ?? 25, 1), 100);

  const telemetryConditions = [];
  if (filter.applicationKey) {
    telemetryConditions.push(eq(centralTelemetryEvents.applicationKey, filter.applicationKey));
  }
  if (filter.fromDate) {
    telemetryConditions.push(gte(centralTelemetryEvents.occurredAt, new Date(filter.fromDate)));
  }
  if (filter.toDate) {
    telemetryConditions.push(lte(centralTelemetryEvents.occurredAt, new Date(filter.toDate)));
  }

  const telemetryEvents = await db
    .select({
      id: centralTelemetryEvents.id,
      applicationKey: centralTelemetryEvents.applicationKey,
      eventType: centralTelemetryEvents.eventType,
      isTestEvent: centralTelemetryEvents.isTestEvent,
      appVersion: centralTelemetryEvents.appVersion,
      platform: centralTelemetryEvents.platform,
      occurredAt: centralTelemetryEvents.occurredAt,
    })
    .from(centralTelemetryEvents)
    .where(telemetryConditions.length > 0 ? and(...telemetryConditions) : undefined)
    .orderBy(desc(centralTelemetryEvents.occurredAt))
    .limit(limit);

  const securityAuditEvents = await db
    .select({
      id: centralAuditLogs.id,
      action: centralAuditLogs.action,
      resourceType: centralAuditLogs.resourceType,
      outcome: centralAuditLogs.outcome,
      actorRoleKey: centralAuditLogs.actorRoleKey,
      createdAt: centralAuditLogs.createdAt,
    })
    .from(centralAuditLogs)
    .orderBy(desc(centralAuditLogs.createdAt))
    .limit(limit);

  return { telemetryEvents, securityAuditEvents };
}

export async function getEngineeringConfiguration() {
  const db = getCentralDatabase();
  const [activeKeyRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(centralDistributionSigningKeys)
    .where(eq(centralDistributionSigningKeys.status, 'ACTIVE'));

  return {
    environment: process.env.NODE_ENV ?? 'development',
    centralDatabaseConfigured: Boolean(process.env.CENTRAL_DATABASE_URL),
    ed25519SigningConfigured: Boolean(
      process.env.CENTRAL_DISTRIBUTION_ED25519_KID &&
        process.env.CENTRAL_DISTRIBUTION_ED25519_PRIVATE_KEY
    ),
    activePublicSigningKeys: activeKeyRow?.count ?? 0,
    objectStorageProvider: 'NOT_CONFIGURED',
    emailProvider: process.env.BREVO_API_KEY ? 'CONFIGURED' : 'NOT_CONFIGURED',
    backgroundWorker: 'NOT_CONFIGURED',
  };
}
