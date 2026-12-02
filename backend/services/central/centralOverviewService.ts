/**
 * GymDeck Central — Executive Overview Aggregation Service (Phase D2)
 *
 * Strictly separates `is_test_installation = true` from `is_test_installation = false`
 * (and requires `release_track = 'PRODUCTION'` for production counts).
 * Never manufactures historical data and never projects member PII or admin secrets.
 */

import { asc, desc, gte, sql } from 'drizzle-orm';
import { CentralDatabase, getCentralDatabase, centralSchema } from '../../shared/central-database';

export interface OverviewInstallationBreakdown {
  total: number;
  test: number;
  production: number;
}

export interface ExecutiveOverviewResponse {
  generatedAt: string;
  windowDays: number;
  summary: {
    registeredOwners: number;
    registeredGyms: number;
    installations: OverviewInstallationBreakdown & {
      latestActivityAt: string | null;
      byApplication: Record<'DESKTOP' | 'OWNER_MOBILE' | 'MEMBER_MOBILE', OverviewInstallationBreakdown>;
    };
  };
  applications: Array<{
    applicationKey: string;
    displayName: string;
    primaryStore: string;
    supportedPlatforms: string[];
    lifecycleState: string;
    isPubliclyPublished: boolean;
    currentProductionVersion: string | null;
    installations: OverviewInstallationBreakdown;
  }>;
  versionDistribution: Array<{
    applicationKey: string;
    appVersion: string;
    isTestInstallation: boolean;
    count: number;
  }>;
  trends: {
    owners: Array<{ date: string; count: number }>;
    gyms: Array<{ date: string; count: number }>;
    installations: Array<{ date: string; testCount: number; productionCount: number }>;
  };
  recentActivity: {
    items: Array<{
      id: string;
      action: string;
      resourceType: string;
      resourceId: string | null;
      outcome: string;
      actorRoleKey: string | null;
      createdAt: string;
    }>;
    pagination: {
      limit: number;
      offset: number;
      total: number;
    };
  };
}

export async function getCentralExecutiveOverview(
  options: {
    trendDays?: number;
    activityLimit?: number;
    activityOffset?: number;
  } = {},
  db: CentralDatabase = getCentralDatabase()
): Promise<ExecutiveOverviewResponse> {
  const windowDays = Math.min(Math.max(options.trendDays ?? 30, 7), 90);
  const activityLimit = Math.min(Math.max(options.activityLimit ?? 15, 1), 50);
  const activityOffset = Math.max(options.activityOffset ?? 0, 0);
  const windowStart = new Date(Date.now() - windowDays * 24 * 60 * 60 * 1000);

  const [ownerCountRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(centralSchema.centralOwnerAccounts);

  const [gymCountRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(centralSchema.centralGymRegistry);

  const installAggRows = await db
    .select({
      applicationKey: centralSchema.centralInstallations.applicationKey,
      isTestInstallation: centralSchema.centralInstallations.isTestInstallation,
      releaseTrack: centralSchema.centralInstallations.releaseTrack,
      count: sql<number>`count(*)::int`,
      latestHeartbeat: sql<string | null>`max(${centralSchema.centralInstallations.lastHeartbeatAt})::text`,
    })
    .from(centralSchema.centralInstallations)
    .groupBy(
      centralSchema.centralInstallations.applicationKey,
      centralSchema.centralInstallations.isTestInstallation,
      centralSchema.centralInstallations.releaseTrack
    );

  const byApplication: Record<
    'DESKTOP' | 'OWNER_MOBILE' | 'MEMBER_MOBILE',
    OverviewInstallationBreakdown
  > = {
    DESKTOP: { total: 0, test: 0, production: 0 },
    OWNER_MOBILE: { total: 0, test: 0, production: 0 },
    MEMBER_MOBILE: { total: 0, test: 0, production: 0 },
  };

  let totalInstalls = 0;
  let totalTestInstalls = 0;
  let totalProdInstalls = 0;
  let latestActivityAt: string | null = null;

  for (const row of installAggRows) {
    const cnt = Number(row.count) || 0;
    totalInstalls += cnt;
    const isProductionVerified =
      row.isTestInstallation === false && row.releaseTrack === 'PRODUCTION';

    if (isProductionVerified) {
      totalProdInstalls += cnt;
    } else {
      // Any non-PRODUCTION or ambiguous installation is never counted as production
      totalTestInstalls += cnt;
    }

    if (
      row.applicationKey === 'DESKTOP' ||
      row.applicationKey === 'OWNER_MOBILE' ||
      row.applicationKey === 'MEMBER_MOBILE'
    ) {
      byApplication[row.applicationKey].total += cnt;
      if (isProductionVerified) {
        byApplication[row.applicationKey].production += cnt;
      } else {
        byApplication[row.applicationKey].test += cnt;
      }
    }

    if (row.latestHeartbeat) {
      const iso = new Date(row.latestHeartbeat).toISOString();
      if (!latestActivityAt || iso > latestActivityAt) {
        latestActivityAt = iso;
      }
    }
  }

  const apps = await db
    .select()
    .from(centralSchema.centralApplications)
    .orderBy(asc(centralSchema.centralApplications.applicationKey));

  const versionRows = await db
    .select({
      applicationKey: centralSchema.centralInstallations.applicationKey,
      appVersion: centralSchema.centralInstallations.appVersion,
      isTestInstallation: centralSchema.centralInstallations.isTestInstallation,
      count: sql<number>`count(*)::int`,
    })
    .from(centralSchema.centralInstallations)
    .groupBy(
      centralSchema.centralInstallations.applicationKey,
      centralSchema.centralInstallations.appVersion,
      centralSchema.centralInstallations.isTestInstallation
    )
    .orderBy(desc(sql`count(*)`), asc(centralSchema.centralInstallations.applicationKey))
    .limit(20);

  const ownerTrendRows = await db
    .select({
      day: sql<string>`to_char(date_trunc('day', ${centralSchema.centralOwnerAccounts.registeredAt} AT TIME ZONE 'UTC'), 'YYYY-MM-DD')`,
      count: sql<number>`count(*)::int`,
    })
    .from(centralSchema.centralOwnerAccounts)
    .where(gte(centralSchema.centralOwnerAccounts.registeredAt, windowStart))
    .groupBy(sql`date_trunc('day', ${centralSchema.centralOwnerAccounts.registeredAt} AT TIME ZONE 'UTC')`)
    .orderBy(asc(sql`date_trunc('day', ${centralSchema.centralOwnerAccounts.registeredAt} AT TIME ZONE 'UTC')`));

  const gymTrendRows = await db
    .select({
      day: sql<string>`to_char(date_trunc('day', ${centralSchema.centralGymRegistry.createdAt} AT TIME ZONE 'UTC'), 'YYYY-MM-DD')`,
      count: sql<number>`count(*)::int`,
    })
    .from(centralSchema.centralGymRegistry)
    .where(gte(centralSchema.centralGymRegistry.createdAt, windowStart))
    .groupBy(sql`date_trunc('day', ${centralSchema.centralGymRegistry.createdAt} AT TIME ZONE 'UTC')`)
    .orderBy(asc(sql`date_trunc('day', ${centralSchema.centralGymRegistry.createdAt} AT TIME ZONE 'UTC')`));

  const installTrendRows = await db
    .select({
      day: sql<string>`to_char(date_trunc('day', ${centralSchema.centralInstallations.installedAt} AT TIME ZONE 'UTC'), 'YYYY-MM-DD')`,
      testCount: sql<number>`count(*) filter (where ${centralSchema.centralInstallations.isTestInstallation} = true or ${centralSchema.centralInstallations.releaseTrack} <> 'PRODUCTION')::int`,
      productionCount: sql<number>`count(*) filter (where ${centralSchema.centralInstallations.isTestInstallation} = false and ${centralSchema.centralInstallations.releaseTrack} = 'PRODUCTION')::int`,
    })
    .from(centralSchema.centralInstallations)
    .where(gte(centralSchema.centralInstallations.installedAt, windowStart))
    .groupBy(sql`date_trunc('day', ${centralSchema.centralInstallations.installedAt} AT TIME ZONE 'UTC')`)
    .orderBy(asc(sql`date_trunc('day', ${centralSchema.centralInstallations.installedAt} AT TIME ZONE 'UTC')`));

  const [auditCountRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(centralSchema.centralAuditLogs);

  const recentAuditRows = await db
    .select({
      id: centralSchema.centralAuditLogs.id,
      action: centralSchema.centralAuditLogs.action,
      resourceType: centralSchema.centralAuditLogs.resourceType,
      resourceId: centralSchema.centralAuditLogs.resourceId,
      outcome: centralSchema.centralAuditLogs.outcome,
      actorRoleKey: centralSchema.centralAuditLogs.actorRoleKey,
      createdAt: centralSchema.centralAuditLogs.createdAt,
    })
    .from(centralSchema.centralAuditLogs)
    .orderBy(desc(centralSchema.centralAuditLogs.createdAt))
    .limit(activityLimit)
    .offset(activityOffset);

  return {
    generatedAt: new Date().toISOString(),
    windowDays,
    summary: {
      registeredOwners: Number(ownerCountRow?.count ?? 0),
      registeredGyms: Number(gymCountRow?.count ?? 0),
      installations: {
        total: totalInstalls,
        test: totalTestInstalls,
        production: totalProdInstalls,
        latestActivityAt,
        byApplication,
      },
    },
    applications: apps.map((app) => {
      const appKey = app.applicationKey as 'DESKTOP' | 'OWNER_MOBILE' | 'MEMBER_MOBILE';
      return {
        applicationKey: app.applicationKey,
        displayName: app.displayName,
        primaryStore: app.primaryStore,
        supportedPlatforms: app.supportedPlatforms,
        lifecycleState: app.lifecycleState,
        isPubliclyPublished: app.isPubliclyPublished,
        currentProductionVersion: app.currentProductionVersion,
        installations: byApplication[appKey] ?? { total: 0, test: 0, production: 0 },
      };
    }),
    versionDistribution: versionRows.map((v) => ({
      applicationKey: v.applicationKey,
      appVersion: v.appVersion,
      isTestInstallation: v.isTestInstallation,
      count: Number(v.count ?? 0),
    })),
    trends: {
      owners: ownerTrendRows.map((r) => ({ date: r.day, count: Number(r.count ?? 0) })),
      gyms: gymTrendRows.map((r) => ({ date: r.day, count: Number(r.count ?? 0) })),
      installations: installTrendRows.map((r) => ({
        date: r.day,
        testCount: Number(r.testCount ?? 0),
        productionCount: Number(r.productionCount ?? 0),
      })),
    },
    recentActivity: {
      items: recentAuditRows.map((row) => ({
        id: row.id,
        action: row.action,
        resourceType: row.resourceType,
        resourceId: row.resourceId,
        outcome: row.outcome,
        actorRoleKey: row.actorRoleKey,
        createdAt: row.createdAt.toISOString(),
      })),
      pagination: {
        limit: activityLimit,
        offset: activityOffset,
        total: Number(auditCountRow?.count ?? 0),
      },
    },
  };
}
