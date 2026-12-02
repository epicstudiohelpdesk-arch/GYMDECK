/**
 * GymDeck Central — Installation Intelligence & Device Registry Service (Phase D3)
 *
 * Strictly read-only. Never exposes raw `deviceFingerprintHash`, credentials,
 * tokens, or member/owner PII. Production counts strictly require:
 *   `is_test_installation = false AND release_track = 'PRODUCTION'`
 */

import { and, asc, desc, eq, gte, ilike, inArray, or, sql, SQL } from 'drizzle-orm';
import { AppError } from '../../shared/errors';
import { CentralDatabase, getCentralDatabase, centralSchema } from '../../shared/central-database';

const SENSITIVE_METADATA_KEY_RE =
  /password|pass|secret|token|otp|code|auth|bearer|cookie|api[_-]?key|email|phone|mobile|name|address|fingerprint|ip/i;

const ALLOWED_TOP_LEVEL_METADATA_KEYS = new Set([
  'source',
  'buildChannel',
  'installerType',
  'arch',
  'locale',
  'timezone',
  'appVariant',
  'schemaVersion',
  'tags',
]);

const MAX_METADATA_DEPTH = 3;
const MAX_METADATA_KEYS = 20;
const MAX_METADATA_ARRAY_ITEMS = 20;
const MAX_METADATA_STRING_LEN = 200;

export const DEVICE_ACTIVE_WINDOW_MS = 24 * 60 * 60 * 1000; // 24 hours
const MAX_FUTURE_HEARTBEAT_SKEW_MS = 5 * 60 * 1000; // 5 minutes

export function safeIsoTimestamp(value: Date | string | null | undefined): string | null {
  if (!value) return null;
  const d = value instanceof Date ? value : new Date(value);
  const ms = d.getTime();
  if (!Number.isFinite(ms)) return null;
  return d.toISOString();
}

function sanitizeMetadataValue(val: unknown, depth: number): unknown {
  if (val === null || val === undefined) return null;
  if (typeof val === 'boolean' || typeof val === 'number') {
    return Number.isFinite(val) || typeof val === 'boolean' ? val : null;
  }
  if (typeof val === 'string') {
    return val.length > MAX_METADATA_STRING_LEN
      ? `${val.slice(0, MAX_METADATA_STRING_LEN)}…`
      : val;
  }
  if (depth >= MAX_METADATA_DEPTH) {
    return '[TRUNCATED_DEPTH]';
  }
  if (Array.isArray(val)) {
    return val
      .slice(0, MAX_METADATA_ARRAY_ITEMS)
      .map((item) => sanitizeMetadataValue(item, depth + 1));
  }
  if (typeof val === 'object') {
    const out: Record<string, unknown> = {};
    const entries = Object.entries(val as Record<string, unknown>).slice(0, MAX_METADATA_KEYS);
    for (const [k, v] of entries) {
      if (SENSITIVE_METADATA_KEY_RE.test(k)) {
        out[k] = '[REDACTED]';
      } else {
        out[k] = sanitizeMetadataValue(v, depth + 1);
      }
    }
    return out;
  }
  return null;
}

/**
 * Allowlist-first metadata sanitizer with recursive object/array traversal,
 * sensitive-key redaction, and strict depth/size bounds.
 */
export function sanitizeNonSensitiveMetadata(raw: unknown): Record<string, unknown> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {};
  }
  const out: Record<string, unknown> = {};
  let accepted = 0;
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (accepted >= MAX_METADATA_KEYS) break;
    if (!ALLOWED_TOP_LEVEL_METADATA_KEYS.has(k) || SENSITIVE_METADATA_KEY_RE.test(k)) {
      continue;
    }
    out[k] = sanitizeMetadataValue(v, 1);
    accepted += 1;
  }
  return out;
}

/**
 * Derive device status from linked installations and heartbeat recency.
 * - `UNLINKED`: no linked installations
 * - `ACTIVE`: at least one `ACTIVE` installation with a valid heartbeat inside `DEVICE_ACTIVE_WINDOW_MS`
 * - `INACTIVE`: linked installations exist, but none have a sufficiently recent valid heartbeat
 */
export function deriveDeviceStatus(
  installations: ReadonlyArray<{ status: string; lastHeartbeatAt: Date | string | null | undefined }>,
  nowMs: number = Date.now()
): 'ACTIVE' | 'INACTIVE' | 'UNLINKED' {
  if (installations.length === 0) {
    return 'UNLINKED';
  }

  for (const inst of installations) {
    if (inst.status !== 'ACTIVE' || !inst.lastHeartbeatAt) continue;
    const hbMs =
      inst.lastHeartbeatAt instanceof Date
        ? inst.lastHeartbeatAt.getTime()
        : new Date(inst.lastHeartbeatAt).getTime();

    if (!Number.isFinite(hbMs)) continue;
    if (hbMs >= nowMs - DEVICE_ACTIVE_WINDOW_MS && hbMs <= nowMs + MAX_FUTURE_HEARTBEAT_SKEW_MS) {
      return 'ACTIVE';
    }
  }

  return 'INACTIVE';
}

function isProductionVerified(isTestInstallation: boolean, releaseTrack: string): boolean {
  return isTestInstallation === false && releaseTrack === 'PRODUCTION';
}

export async function getInstallationAnalytics(
  options: { trendDays?: number } = {},
  db: CentralDatabase = getCentralDatabase()
) {
  const windowDays = Math.min(Math.max(options.trendDays ?? 30, 7), 90);
  const windowStart = new Date(Date.now() - windowDays * 24 * 60 * 60 * 1000);

  const [deviceCountRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(centralSchema.centralDevices);

  const installAggRows = await db
    .select({
      applicationKey: centralSchema.centralInstallations.applicationKey,
      isTestInstallation: centralSchema.centralInstallations.isTestInstallation,
      releaseTrack: centralSchema.centralInstallations.releaseTrack,
      platform: centralSchema.centralInstallations.platform,
      count: sql<number>`count(*)::int`,
    })
    .from(centralSchema.centralInstallations)
    .groupBy(
      centralSchema.centralInstallations.applicationKey,
      centralSchema.centralInstallations.isTestInstallation,
      centralSchema.centralInstallations.releaseTrack,
      centralSchema.centralInstallations.platform
    );

  let totalInstallations = 0;
  let productionInstallations = 0;
  let testInstallations = 0;

  const byAppMap = new Map<string, { total: number; test: number; production: number }>();
  const byTrackMap = new Map<string, { releaseTrack: string; total: number; test: number; production: number }>();
  const byPlatformMap = new Map<string, { platform: string; total: number; test: number; production: number }>();

  for (const row of installAggRows) {
    const cnt = Number(row.count) || 0;
    const prod = isProductionVerified(row.isTestInstallation, row.releaseTrack);
    totalInstallations += cnt;
    if (prod) productionInstallations += cnt;
    else testInstallations += cnt;

    const appEntry = byAppMap.get(row.applicationKey) ?? { total: 0, test: 0, production: 0 };
    appEntry.total += cnt;
    if (prod) appEntry.production += cnt;
    else appEntry.test += cnt;
    byAppMap.set(row.applicationKey, appEntry);

    const trackEntry = byTrackMap.get(row.releaseTrack) ?? {
      releaseTrack: row.releaseTrack,
      total: 0,
      test: 0,
      production: 0,
    };
    trackEntry.total += cnt;
    if (prod) trackEntry.production += cnt;
    else trackEntry.test += cnt;
    byTrackMap.set(row.releaseTrack, trackEntry);

    const platEntry = byPlatformMap.get(row.platform) ?? {
      platform: row.platform,
      total: 0,
      test: 0,
      production: 0,
    };
    platEntry.total += cnt;
    if (prod) platEntry.production += cnt;
    else platEntry.test += cnt;
    byPlatformMap.set(row.platform, platEntry);
  }

  const apps = await db
    .select()
    .from(centralSchema.centralApplications)
    .orderBy(asc(centralSchema.centralApplications.applicationKey));

  const versionRows = await db
    .select({
      applicationKey: centralSchema.centralInstallations.applicationKey,
      appVersion: centralSchema.centralInstallations.appVersion,
      releaseTrack: centralSchema.centralInstallations.releaseTrack,
      isTestInstallation: centralSchema.centralInstallations.isTestInstallation,
      count: sql<number>`count(*)::int`,
    })
    .from(centralSchema.centralInstallations)
    .groupBy(
      centralSchema.centralInstallations.applicationKey,
      centralSchema.centralInstallations.appVersion,
      centralSchema.centralInstallations.releaseTrack,
      centralSchema.centralInstallations.isTestInstallation
    )
    .orderBy(desc(sql`count(*)`), asc(centralSchema.centralInstallations.applicationKey))
    .limit(25);

  const trendRows = await db
    .select({
      day: sql<string>`to_char(date_trunc('day', ${centralSchema.centralInstallations.installedAt} AT TIME ZONE 'UTC'), 'YYYY-MM-DD')`,
      testCount: sql<number>`count(*) filter (where ${centralSchema.centralInstallations.isTestInstallation} = true or ${centralSchema.centralInstallations.releaseTrack} <> 'PRODUCTION')::int`,
      productionCount: sql<number>`count(*) filter (where ${centralSchema.centralInstallations.isTestInstallation} = false and ${centralSchema.centralInstallations.releaseTrack} = 'PRODUCTION')::int`,
    })
    .from(centralSchema.centralInstallations)
    .where(gte(centralSchema.centralInstallations.installedAt, windowStart))
    .groupBy(sql`date_trunc('day', ${centralSchema.centralInstallations.installedAt} AT TIME ZONE 'UTC')`)
    .orderBy(asc(sql`date_trunc('day', ${centralSchema.centralInstallations.installedAt} AT TIME ZONE 'UTC')`));

  const recentInstalls = await db
    .select({
      id: centralSchema.centralInstallations.id,
      installationId: centralSchema.centralInstallations.installationId,
      applicationKey: centralSchema.centralInstallations.applicationKey,
      platform: centralSchema.centralInstallations.platform,
      appVersion: centralSchema.centralInstallations.appVersion,
      releaseTrack: centralSchema.centralInstallations.releaseTrack,
      isTestInstallation: centralSchema.centralInstallations.isTestInstallation,
      status: centralSchema.centralInstallations.status,
      lastHeartbeatAt: centralSchema.centralInstallations.lastHeartbeatAt,
    })
    .from(centralSchema.centralInstallations)
    .orderBy(desc(centralSchema.centralInstallations.lastHeartbeatAt))
    .limit(10);

  return {
    generatedAt: new Date().toISOString(),
    windowDays,
    dataScopeNote:
      'Figures reflect Central-recorded installations only, not external Microsoft Store or Google Play download totals.',
    summary: {
      totalInstallations,
      productionInstallations,
      testInstallations,
      registeredDevices: Number(deviceCountRow?.count ?? 0),
      applicationsRepresented: Array.from(byAppMap.values()).filter((a) => a.total > 0).length,
    },
    byApplication: apps.map((app) => ({
      applicationKey: app.applicationKey,
      displayName: app.displayName,
      primaryStore: app.primaryStore,
      lifecycleState: app.lifecycleState,
      isPubliclyPublished: app.isPubliclyPublished,
      installations: byAppMap.get(app.applicationKey) ?? { total: 0, test: 0, production: 0 },
    })),
    byVersion: versionRows.map((v) => ({
      applicationKey: v.applicationKey,
      appVersion: v.appVersion,
      releaseTrack: v.releaseTrack,
      classification: isProductionVerified(v.isTestInstallation, v.releaseTrack)
        ? ('PRODUCTION' as const)
        : ('TEST' as const),
      count: Number(v.count ?? 0),
    })),
    byReleaseTrack: Array.from(byTrackMap.values()).sort((a, b) => b.total - a.total),
    byPlatform: Array.from(byPlatformMap.values()).sort((a, b) => b.total - a.total),
    registrationsOverTime: trendRows.map((r) => ({
      date: r.day,
      testCount: Number(r.testCount ?? 0),
      productionCount: Number(r.productionCount ?? 0),
    })),
    recentActivity: recentInstalls.map((r) => ({
      id: r.id,
      installationId: r.installationId,
      applicationKey: r.applicationKey,
      platform: r.platform,
      appVersion: r.appVersion,
      releaseTrack: r.releaseTrack,
      classification: isProductionVerified(r.isTestInstallation, r.releaseTrack)
        ? ('PRODUCTION' as const)
        : ('TEST' as const),
      status: r.status,
      lastHeartbeatAt: r.lastHeartbeatAt.toISOString(),
    })),
  };
}

export interface ListInstallationsQuery {
  search?: string;
  applicationKey?: string;
  platform?: string;
  appVersion?: string;
  releaseTrack?: string;
  environment?: 'TEST' | 'PRODUCTION';
  status?: string;
  sortBy?: 'lastHeartbeatAt' | 'installedAt' | 'appVersion' | 'applicationKey';
  sortOrder?: 'asc' | 'desc';
  limit?: number;
  offset?: number;
}

export async function listCentralInstallations(
  query: ListInstallationsQuery = {},
  db: CentralDatabase = getCentralDatabase()
) {
  const limit = Math.min(Math.max(query.limit ?? 20, 1), 100);
  const offset = Math.max(query.offset ?? 0, 0);

  const conditions: SQL[] = [];
  if (query.applicationKey) {
    conditions.push(eq(centralSchema.centralInstallations.applicationKey, query.applicationKey));
  }
  if (query.platform) {
    conditions.push(eq(centralSchema.centralInstallations.platform, query.platform));
  }
  if (query.appVersion) {
    conditions.push(eq(centralSchema.centralInstallations.appVersion, query.appVersion));
  }
  if (query.releaseTrack) {
    conditions.push(eq(centralSchema.centralInstallations.releaseTrack, query.releaseTrack));
  }
  if (query.status) {
    conditions.push(eq(centralSchema.centralInstallations.status, query.status));
  }
  if (query.environment === 'PRODUCTION') {
    conditions.push(eq(centralSchema.centralInstallations.isTestInstallation, false));
    conditions.push(eq(centralSchema.centralInstallations.releaseTrack, 'PRODUCTION'));
  } else if (query.environment === 'TEST') {
    conditions.push(
      or(
        eq(centralSchema.centralInstallations.isTestInstallation, true),
        sql`${centralSchema.centralInstallations.releaseTrack} <> 'PRODUCTION'`
      )!
    );
  }
  if (query.search && query.search.trim()) {
    const pattern = `%${query.search.trim()}%`;
    conditions.push(
      or(
        ilike(centralSchema.centralInstallations.installationId, pattern),
        ilike(centralSchema.centralInstallations.appVersion, pattern),
        ilike(centralSchema.centralInstallations.externalGymId, pattern)
      )!
    );
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  const [countRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(centralSchema.centralInstallations)
    .where(whereClause);

  const sortCol =
    query.sortBy === 'installedAt'
      ? centralSchema.centralInstallations.installedAt
      : query.sortBy === 'appVersion'
      ? centralSchema.centralInstallations.appVersion
      : query.sortBy === 'applicationKey'
      ? centralSchema.centralInstallations.applicationKey
      : centralSchema.centralInstallations.lastHeartbeatAt;

  const orderFn = query.sortOrder === 'asc' ? asc(sortCol) : desc(sortCol);

  const rows = await db
    .select({
      id: centralSchema.centralInstallations.id,
      installationId: centralSchema.centralInstallations.installationId,
      applicationKey: centralSchema.centralInstallations.applicationKey,
      deviceId: centralSchema.centralInstallations.deviceId,
      externalGymId: centralSchema.centralInstallations.externalGymId,
      distributionChannel: centralSchema.centralInstallations.distributionChannel,
      releaseTrack: centralSchema.centralInstallations.releaseTrack,
      platform: centralSchema.centralInstallations.platform,
      appVersion: centralSchema.centralInstallations.appVersion,
      buildNumber: centralSchema.centralInstallations.buildNumber,
      status: centralSchema.centralInstallations.status,
      isTestInstallation: centralSchema.centralInstallations.isTestInstallation,
      installedAt: centralSchema.centralInstallations.installedAt,
      lastHeartbeatAt: centralSchema.centralInstallations.lastHeartbeatAt,
      lastSyncStatus: centralSchema.centralInstallations.lastSyncStatus,
      metadata: centralSchema.centralInstallations.metadata,
    })
    .from(centralSchema.centralInstallations)
    .where(whereClause)
    .orderBy(orderFn)
    .limit(limit)
    .offset(offset);

  return {
    items: rows.map((row) => ({
      id: row.id,
      installationId: row.installationId,
      applicationKey: row.applicationKey,
      deviceId: row.deviceId,
      externalGymId: row.externalGymId,
      distributionChannel: row.distributionChannel,
      releaseTrack: row.releaseTrack,
      platform: row.platform,
      appVersion: row.appVersion,
      buildNumber: row.buildNumber,
      status: row.status,
      classification: isProductionVerified(row.isTestInstallation, row.releaseTrack)
        ? ('PRODUCTION' as const)
        : ('TEST' as const),
      installedAt: row.installedAt.toISOString(),
      lastHeartbeatAt: row.lastHeartbeatAt.toISOString(),
      lastSyncStatus: row.lastSyncStatus,
      metadata: sanitizeNonSensitiveMetadata(row.metadata),
    })),
    pagination: {
      limit,
      offset,
      total: Number(countRow?.count ?? 0),
    },
  };
}

export async function getCentralInstallationById(
  id: string,
  db: CentralDatabase = getCentralDatabase()
) {
  const [row] = await db
    .select()
    .from(centralSchema.centralInstallations)
    .where(eq(centralSchema.centralInstallations.id, id))
    .limit(1);

  if (!row) {
    throw AppError.notFound('Installation record not found');
  }

  let device: {
    id: string;
    platform: string;
    osVersion: string | null;
    deviceModel: string | null;
    architecture: string | null;
    firstSeenAt: string;
    lastSeenAt: string;
  } | null = null;

  if (row.deviceId) {
    const [devRow] = await db
      .select({
        id: centralSchema.centralDevices.id,
        platform: centralSchema.centralDevices.platform,
        osVersion: centralSchema.centralDevices.osVersion,
        deviceModel: centralSchema.centralDevices.deviceModel,
        architecture: centralSchema.centralDevices.architecture,
        firstSeenAt: centralSchema.centralDevices.firstSeenAt,
        lastSeenAt: centralSchema.centralDevices.lastSeenAt,
      })
      .from(centralSchema.centralDevices)
      .where(eq(centralSchema.centralDevices.id, row.deviceId))
      .limit(1);

    if (devRow) {
      device = {
        ...devRow,
        firstSeenAt: devRow.firstSeenAt.toISOString(),
        lastSeenAt: devRow.lastSeenAt.toISOString(),
      };
    }
  }

  const events = await db
    .select({
      id: centralSchema.centralTelemetryEvents.id,
      eventId: centralSchema.centralTelemetryEvents.eventId,
      eventType: centralSchema.centralTelemetryEvents.eventType,
      appVersion: centralSchema.centralTelemetryEvents.appVersion,
      releaseTrack: centralSchema.centralTelemetryEvents.releaseTrack,
      isTestEvent: centralSchema.centralTelemetryEvents.isTestEvent,
      occurredAt: centralSchema.centralTelemetryEvents.occurredAt,
      receivedAt: centralSchema.centralTelemetryEvents.receivedAt,
    })
    .from(centralSchema.centralTelemetryEvents)
    .where(eq(centralSchema.centralTelemetryEvents.installationId, row.installationId))
    .orderBy(desc(centralSchema.centralTelemetryEvents.occurredAt))
    .limit(20);

  return {
    installation: {
      id: row.id,
      installationId: row.installationId,
      applicationKey: row.applicationKey,
      deviceId: row.deviceId,
      externalGymId: row.externalGymId,
      distributionChannel: row.distributionChannel,
      releaseTrack: row.releaseTrack,
      platform: row.platform,
      appVersion: row.appVersion,
      buildNumber: row.buildNumber,
      status: row.status,
      classification: isProductionVerified(row.isTestInstallation, row.releaseTrack)
        ? ('PRODUCTION' as const)
        : ('TEST' as const),
      installedAt: row.installedAt.toISOString(),
      lastHeartbeatAt: row.lastHeartbeatAt.toISOString(),
      lastSyncStatus: row.lastSyncStatus,
      metadata: sanitizeNonSensitiveMetadata(row.metadata),
    },
    device,
    recentEvents: events.map((e) => ({
      ...e,
      occurredAt: safeIsoTimestamp(e.occurredAt) ?? e.receivedAt.toISOString(),
      receivedAt: safeIsoTimestamp(e.receivedAt) ?? new Date().toISOString(),
    })),
  };
}

export async function listCentralDevices(
  query: {
    search?: string;
    applicationKey?: string;
    platform?: string;
    limit?: number;
    offset?: number;
  } = {},
  db: CentralDatabase = getCentralDatabase()
) {
  const limit = Math.min(Math.max(query.limit ?? 20, 1), 100);
  const offset = Math.max(query.offset ?? 0, 0);

  const conditions: SQL[] = [];
  if (query.platform) {
    conditions.push(eq(centralSchema.centralDevices.platform, query.platform));
  }
  if (query.search && query.search.trim()) {
    const pattern = `%${query.search.trim()}%`;
    conditions.push(
      or(
        ilike(centralSchema.centralDevices.deviceModel, pattern),
        ilike(centralSchema.centralDevices.osVersion, pattern),
        ilike(centralSchema.centralDevices.architecture, pattern)
      )!
    );
  }
  if (query.applicationKey) {
    conditions.push(
      sql`EXISTS (
        SELECT 1 FROM central_installations ci
        WHERE ci.device_id = ${centralSchema.centralDevices.id}
          AND ci.application_key = ${query.applicationKey}
      )`
    );
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  const [countRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(centralSchema.centralDevices)
    .where(whereClause);

  const devices = await db
    .select({
      id: centralSchema.centralDevices.id,
      platform: centralSchema.centralDevices.platform,
      osVersion: centralSchema.centralDevices.osVersion,
      deviceModel: centralSchema.centralDevices.deviceModel,
      architecture: centralSchema.centralDevices.architecture,
      firstSeenAt: centralSchema.centralDevices.firstSeenAt,
      lastSeenAt: centralSchema.centralDevices.lastSeenAt,
    })
    .from(centralSchema.centralDevices)
    .where(whereClause)
    .orderBy(desc(centralSchema.centralDevices.lastSeenAt))
    .limit(limit)
    .offset(offset);

  const deviceIds = devices.map((d) => d.id);
  const installStats = new Map<
    string,
    {
      count: number;
      apps: Set<string>;
      installations: Array<{ status: string; lastHeartbeatAt: Date | null }>;
    }
  >();

  if (deviceIds.length > 0) {
    const linked = await db
      .select({
        deviceId: centralSchema.centralInstallations.deviceId,
        applicationKey: centralSchema.centralInstallations.applicationKey,
        status: centralSchema.centralInstallations.status,
        lastHeartbeatAt: centralSchema.centralInstallations.lastHeartbeatAt,
      })
      .from(centralSchema.centralInstallations)
      .where(inArray(centralSchema.centralInstallations.deviceId, deviceIds));

    for (const row of linked) {
      if (!row.deviceId) continue;
      const entry = installStats.get(row.deviceId) ?? {
        count: 0,
        apps: new Set<string>(),
        installations: [],
      };
      entry.count += 1;
      entry.apps.add(row.applicationKey);
      entry.installations.push({
        status: row.status,
        lastHeartbeatAt: row.lastHeartbeatAt,
      });
      installStats.set(row.deviceId, entry);
    }
  }

  return {
    items: devices.map((d) => {
      const stats = installStats.get(d.id);
      const isIncomplete = !d.osVersion && !d.deviceModel && !d.architecture;
      const derivedStatus = deriveDeviceStatus(stats?.installations ?? []);

      return {
        id: d.id,
        platform: d.platform,
        osVersion: d.osVersion,
        deviceModel: d.deviceModel,
        architecture: d.architecture,
        metadataComplete: !isIncomplete,
        derivedStatus,
        associatedApplications: stats ? Array.from(stats.apps).sort() : [],
        installationCount: stats?.count ?? 0,
        firstSeenAt: d.firstSeenAt.toISOString(),
        lastSeenAt: d.lastSeenAt.toISOString(),
      };
    }),
    pagination: {
      limit,
      offset,
      total: Number(countRow?.count ?? 0),
    },
  };
}

export async function getCentralDeviceById(
  id: string,
  db: CentralDatabase = getCentralDatabase()
) {
  const [d] = await db
    .select({
      id: centralSchema.centralDevices.id,
      platform: centralSchema.centralDevices.platform,
      osVersion: centralSchema.centralDevices.osVersion,
      deviceModel: centralSchema.centralDevices.deviceModel,
      architecture: centralSchema.centralDevices.architecture,
      firstSeenAt: centralSchema.centralDevices.firstSeenAt,
      lastSeenAt: centralSchema.centralDevices.lastSeenAt,
    })
    .from(centralSchema.centralDevices)
    .where(eq(centralSchema.centralDevices.id, id))
    .limit(1);

  if (!d) {
    throw AppError.notFound('Device record not found');
  }

  const installations = await db
    .select({
      id: centralSchema.centralInstallations.id,
      installationId: centralSchema.centralInstallations.installationId,
      applicationKey: centralSchema.centralInstallations.applicationKey,
      platform: centralSchema.centralInstallations.platform,
      appVersion: centralSchema.centralInstallations.appVersion,
      releaseTrack: centralSchema.centralInstallations.releaseTrack,
      isTestInstallation: centralSchema.centralInstallations.isTestInstallation,
      status: centralSchema.centralInstallations.status,
      installedAt: centralSchema.centralInstallations.installedAt,
      lastHeartbeatAt: centralSchema.centralInstallations.lastHeartbeatAt,
    })
    .from(centralSchema.centralInstallations)
    .where(eq(centralSchema.centralInstallations.deviceId, d.id))
    .orderBy(desc(centralSchema.centralInstallations.lastHeartbeatAt));

  const isIncomplete = !d.osVersion && !d.deviceModel && !d.architecture;

  return {
    device: {
      id: d.id,
      platform: d.platform,
      osVersion: d.osVersion,
      deviceModel: d.deviceModel,
      architecture: d.architecture,
      metadataComplete: !isIncomplete,
      derivedStatus: deriveDeviceStatus(installations),
      associatedApplications: Array.from(new Set(installations.map((i) => i.applicationKey))).sort(),
      installationCount: installations.length,
      firstSeenAt: d.firstSeenAt.toISOString(),
      lastSeenAt: d.lastSeenAt.toISOString(),
    },
    installations: installations.map((i) => ({
      id: i.id,
      installationId: i.installationId,
      applicationKey: i.applicationKey,
      platform: i.platform,
      appVersion: i.appVersion,
      releaseTrack: i.releaseTrack,
      classification: isProductionVerified(i.isTestInstallation, i.releaseTrack)
        ? ('PRODUCTION' as const)
        : ('TEST' as const),
      status: i.status,
      installedAt: i.installedAt.toISOString(),
      lastHeartbeatAt: i.lastHeartbeatAt.toISOString(),
    })),
  };
}
