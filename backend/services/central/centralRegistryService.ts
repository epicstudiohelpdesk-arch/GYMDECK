/**
 * GymDeck Central — Owner & Gym Registry Service (Phase D4.1)
 *
 * Strictly read-only. Reuses `central_owner_accounts`, `central_gym_registry`,
 * `central_owner_gym_links`, and `central_installations`.
 * Never exposes `phone`, member PII, passwords, tokens, or `deviceFingerprintHash`.
 * Masks email addresses unless the caller holds `central.owners.contact.read`.
 */

import { and, asc, desc, eq, ilike, inArray, or, sql, SQL } from 'drizzle-orm';
import { AppError } from '../../shared/errors';
import { CentralDatabase, getCentralDatabase, centralSchema } from '../../shared/central-database';

export function maskOwnerEmail(email: string): string {
  const parts = email.split('@');
  if (parts.length !== 2) return '***';
  const [local, domain] = parts;
  const prefix = (local ?? '').slice(0, 2);
  return `${prefix}***@${domain}`;
}

function safeIso(d: Date | null | undefined): string | null {
  if (!d) return null;
  const ms = d.getTime();
  return Number.isFinite(ms) ? d.toISOString() : null;
}

export async function listCentralOwners(
  query: {
    search?: string;
    accountStatus?: string;
    sortBy?: 'registeredAt' | 'fullName';
    sortOrder?: 'asc' | 'desc';
    limit?: number;
    offset?: number;
  } = {},
  context: { canViewContact: boolean },
  db: CentralDatabase = getCentralDatabase()
) {
  const limit = Math.min(Math.max(query.limit ?? 20, 1), 100);
  const offset = Math.max(query.offset ?? 0, 0);

  const conditions: SQL[] = [];
  if (query.accountStatus) {
    conditions.push(eq(centralSchema.centralOwnerAccounts.accountStatus, query.accountStatus));
  }
  if (query.search && query.search.trim()) {
    const pattern = `%${query.search.trim()}%`;
    const searchCols: SQL[] = [
      ilike(centralSchema.centralOwnerAccounts.fullName, pattern),
      ilike(centralSchema.centralOwnerAccounts.externalOwnerId, pattern),
      sql`${centralSchema.centralOwnerAccounts.id}::text ILIKE ${pattern}`,
    ];
    if (context.canViewContact) {
      searchCols.push(ilike(centralSchema.centralOwnerAccounts.email, pattern));
    }
    conditions.push(or(...searchCols)!);
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  const [countRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(centralSchema.centralOwnerAccounts)
    .where(whereClause);

  const sortCol =
    query.sortBy === 'fullName'
      ? centralSchema.centralOwnerAccounts.fullName
      : centralSchema.centralOwnerAccounts.registeredAt;
  const orderFn = query.sortOrder === 'asc' ? asc(sortCol) : desc(sortCol);

  const owners = await db
    .select({
      id: centralSchema.centralOwnerAccounts.id,
      externalOwnerId: centralSchema.centralOwnerAccounts.externalOwnerId,
      email: centralSchema.centralOwnerAccounts.email,
      fullName: centralSchema.centralOwnerAccounts.fullName,
      accountStatus: centralSchema.centralOwnerAccounts.accountStatus,
      ownerAppEnrolled: centralSchema.centralOwnerAccounts.ownerAppEnrolled,
      registeredAt: centralSchema.centralOwnerAccounts.registeredAt,
      lastSeenAt: centralSchema.centralOwnerAccounts.lastSeenAt,
    })
    .from(centralSchema.centralOwnerAccounts)
    .where(whereClause)
    .orderBy(orderFn)
    .limit(limit)
    .offset(offset);

  const ownerIds = owners.map((o) => o.id);
  const gymCounts = new Map<string, number>();
  const ownerGymIdsMap = new Map<string, string[]>();

  if (ownerIds.length > 0) {
    const links = await db
      .select({
        ownerAccountId: centralSchema.centralOwnerGymLinks.ownerAccountId,
        gymRegistryId: centralSchema.centralOwnerGymLinks.gymRegistryId,
      })
      .from(centralSchema.centralOwnerGymLinks)
      .where(inArray(centralSchema.centralOwnerGymLinks.ownerAccountId, ownerIds));

    for (const l of links) {
      gymCounts.set(l.ownerAccountId, (gymCounts.get(l.ownerAccountId) ?? 0) + 1);
      const list = ownerGymIdsMap.get(l.ownerAccountId) ?? [];
      list.push(l.gymRegistryId);
      ownerGymIdsMap.set(l.ownerAccountId, list);
    }
  }

  const allGymIds = Array.from(
    new Set(Array.from(ownerGymIdsMap.values()).flat())
  );
  const gymInstallStats = new Map<string, { count: number; apps: Set<string> }>();

  if (allGymIds.length > 0) {
    const installs = await db
      .select({
        gymRegistryId: centralSchema.centralInstallations.gymRegistryId,
        applicationKey: centralSchema.centralInstallations.applicationKey,
      })
      .from(centralSchema.centralInstallations)
      .where(inArray(centralSchema.centralInstallations.gymRegistryId, allGymIds));

    for (const inst of installs) {
      if (!inst.gymRegistryId) continue;
      const entry = gymInstallStats.get(inst.gymRegistryId) ?? { count: 0, apps: new Set() };
      entry.count += 1;
      entry.apps.add(inst.applicationKey);
      gymInstallStats.set(inst.gymRegistryId, entry);
    }
  }

  return {
    items: owners.map((o) => {
      const linkedGyms = ownerGymIdsMap.get(o.id) ?? [];
      let installCount = 0;
      const apps = new Set<string>();
      for (const gid of linkedGyms) {
        const gStats = gymInstallStats.get(gid);
        if (gStats) {
          installCount += gStats.count;
          for (const a of gStats.apps) apps.add(a);
        }
      }

      return {
        id: o.id,
        externalOwnerId: o.externalOwnerId,
        fullName: o.fullName,
        email: context.canViewContact ? o.email : maskOwnerEmail(o.email),
        emailMasked: !context.canViewContact,
        accountStatus: o.accountStatus,
        ownerAppEnrolled: o.ownerAppEnrolled,
        registeredAt: o.registeredAt.toISOString(),
        lastSeenAt: safeIso(o.lastSeenAt),
        gymCount: gymCounts.get(o.id) ?? 0,
        installationCount: installCount,
        associatedApplications: Array.from(apps).sort(),
      };
    }),
    pagination: {
      limit,
      offset,
      total: Number(countRow?.count ?? 0),
    },
  };
}

export async function getCentralOwnerById(
  id: string,
  context: { canViewContact: boolean },
  db: CentralDatabase = getCentralDatabase()
) {
  const [owner] = await db
    .select({
      id: centralSchema.centralOwnerAccounts.id,
      externalOwnerId: centralSchema.centralOwnerAccounts.externalOwnerId,
      email: centralSchema.centralOwnerAccounts.email,
      fullName: centralSchema.centralOwnerAccounts.fullName,
      accountStatus: centralSchema.centralOwnerAccounts.accountStatus,
      ownerAppEnrolled: centralSchema.centralOwnerAccounts.ownerAppEnrolled,
      registeredAt: centralSchema.centralOwnerAccounts.registeredAt,
      lastSeenAt: centralSchema.centralOwnerAccounts.lastSeenAt,
      createdAt: centralSchema.centralOwnerAccounts.createdAt,
      updatedAt: centralSchema.centralOwnerAccounts.updatedAt,
    })
    .from(centralSchema.centralOwnerAccounts)
    .where(eq(centralSchema.centralOwnerAccounts.id, id))
    .limit(1);

  if (!owner) {
    throw AppError.notFound('Owner account not found');
  }

  const linkedGyms = await db
    .select({
      linkId: centralSchema.centralOwnerGymLinks.id,
      relationshipRole: centralSchema.centralOwnerGymLinks.relationshipRole,
      isPrimary: centralSchema.centralOwnerGymLinks.isPrimary,
      linkedAt: centralSchema.centralOwnerGymLinks.createdAt,
      gymId: centralSchema.centralGymRegistry.id,
      externalGymId: centralSchema.centralGymRegistry.externalGymId,
      gymName: centralSchema.centralGymRegistry.gymName,
      city: centralSchema.centralGymRegistry.city,
      state: centralSchema.centralGymRegistry.state,
      country: centralSchema.centralGymRegistry.country,
      status: centralSchema.centralGymRegistry.status,
      planTier: centralSchema.centralGymRegistry.planTier,
      lastSyncedAt: centralSchema.centralGymRegistry.lastSyncedAt,
    })
    .from(centralSchema.centralOwnerGymLinks)
    .innerJoin(
      centralSchema.centralGymRegistry,
      eq(centralSchema.centralOwnerGymLinks.gymRegistryId, centralSchema.centralGymRegistry.id)
    )
    .where(eq(centralSchema.centralOwnerGymLinks.ownerAccountId, owner.id))
    .orderBy(desc(centralSchema.centralOwnerGymLinks.isPrimary), asc(centralSchema.centralGymRegistry.gymName));

  const gymIds = linkedGyms.map((g) => g.gymId);
  const installations =
    gymIds.length > 0
      ? await db
          .select({
            id: centralSchema.centralInstallations.id,
            installationId: centralSchema.centralInstallations.installationId,
            gymRegistryId: centralSchema.centralInstallations.gymRegistryId,
            applicationKey: centralSchema.centralInstallations.applicationKey,
            platform: centralSchema.centralInstallations.platform,
            appVersion: centralSchema.centralInstallations.appVersion,
            releaseTrack: centralSchema.centralInstallations.releaseTrack,
            isTestInstallation: centralSchema.centralInstallations.isTestInstallation,
            status: centralSchema.centralInstallations.status,
            lastHeartbeatAt: centralSchema.centralInstallations.lastHeartbeatAt,
          })
          .from(centralSchema.centralInstallations)
          .where(inArray(centralSchema.centralInstallations.gymRegistryId, gymIds))
          .orderBy(desc(centralSchema.centralInstallations.lastHeartbeatAt))
          .limit(50)
      : [];

  return {
    owner: {
      id: owner.id,
      externalOwnerId: owner.externalOwnerId,
      fullName: owner.fullName,
      email: context.canViewContact ? owner.email : maskOwnerEmail(owner.email),
      emailMasked: !context.canViewContact,
      accountStatus: owner.accountStatus,
      ownerAppEnrolled: owner.ownerAppEnrolled,
      registeredAt: owner.registeredAt.toISOString(),
      lastSeenAt: safeIso(owner.lastSeenAt),
      createdAt: owner.createdAt.toISOString(),
      updatedAt: owner.updatedAt.toISOString(),
    },
    gyms: linkedGyms.map((g) => ({
      ...g,
      linkedAt: g.linkedAt.toISOString(),
      lastSyncedAt: safeIso(g.lastSyncedAt),
    })),
    installations: installations.map((i) => ({
      id: i.id,
      installationId: i.installationId,
      gymRegistryId: i.gymRegistryId,
      applicationKey: i.applicationKey,
      platform: i.platform,
      appVersion: i.appVersion,
      releaseTrack: i.releaseTrack,
      classification:
        i.isTestInstallation === false && i.releaseTrack === 'PRODUCTION' ? 'PRODUCTION' : 'TEST',
      status: i.status,
      lastHeartbeatAt: i.lastHeartbeatAt.toISOString(),
    })),
  };
}

export async function listCentralGyms(
  query: {
    search?: string;
    status?: string;
    applicationKey?: string;
    sortBy?: 'createdAt' | 'gymName' | 'lastSyncedAt';
    sortOrder?: 'asc' | 'desc';
    limit?: number;
    offset?: number;
  } = {},
  context: { canViewContact: boolean },
  db: CentralDatabase = getCentralDatabase()
) {
  const limit = Math.min(Math.max(query.limit ?? 20, 1), 100);
  const offset = Math.max(query.offset ?? 0, 0);

  const conditions: SQL[] = [];
  if (query.status) {
    conditions.push(eq(centralSchema.centralGymRegistry.status, query.status));
  }
  if (query.applicationKey) {
    conditions.push(
      sql`EXISTS (
        SELECT 1 FROM central_installations ci
        WHERE ci.gym_registry_id = ${centralSchema.centralGymRegistry.id}
          AND ci.application_key = ${query.applicationKey}
      )`
    );
  }
  if (query.search && query.search.trim()) {
    const pattern = `%${query.search.trim()}%`;
    const ownerEmailCondition = context.canViewContact
      ? sql`OR co.email ILIKE ${pattern}`
      : sql``;
    conditions.push(
      or(
        ilike(centralSchema.centralGymRegistry.gymName, pattern),
        ilike(centralSchema.centralGymRegistry.externalGymId, pattern),
        sql`${centralSchema.centralGymRegistry.id}::text ILIKE ${pattern}`,
        sql`EXISTS (
          SELECT 1 FROM central_owner_gym_links ogl
          JOIN central_owner_accounts co ON co.id = ogl.owner_account_id
          WHERE ogl.gym_registry_id = ${centralSchema.centralGymRegistry.id}
            AND (co.full_name ILIKE ${pattern} ${ownerEmailCondition})
        )`
      )!
    );
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  const [countRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(centralSchema.centralGymRegistry)
    .where(whereClause);

  const sortCol =
    query.sortBy === 'gymName'
      ? centralSchema.centralGymRegistry.gymName
      : query.sortBy === 'lastSyncedAt'
      ? centralSchema.centralGymRegistry.lastSyncedAt
      : centralSchema.centralGymRegistry.createdAt;
  const orderFn = query.sortOrder === 'asc' ? asc(sortCol) : desc(sortCol);

  const gyms = await db
    .select({
      id: centralSchema.centralGymRegistry.id,
      externalGymId: centralSchema.centralGymRegistry.externalGymId,
      gymName: centralSchema.centralGymRegistry.gymName,
      city: centralSchema.centralGymRegistry.city,
      state: centralSchema.centralGymRegistry.state,
      country: centralSchema.centralGymRegistry.country,
      status: centralSchema.centralGymRegistry.status,
      planTier: centralSchema.centralGymRegistry.planTier,
      lastSyncedAt: centralSchema.centralGymRegistry.lastSyncedAt,
      createdAt: centralSchema.centralGymRegistry.createdAt,
    })
    .from(centralSchema.centralGymRegistry)
    .where(whereClause)
    .orderBy(orderFn)
    .limit(limit)
    .offset(offset);

  const gymIds = gyms.map((g) => g.id);
  const ownerMap = new Map<string, Array<{ ownerId: string; fullName: string; isPrimary: boolean }>>();
  const installStats = new Map<string, { count: number; apps: Set<string> }>();

  if (gymIds.length > 0) {
    const ownerLinks = await db
      .select({
        gymRegistryId: centralSchema.centralOwnerGymLinks.gymRegistryId,
        ownerId: centralSchema.centralOwnerAccounts.id,
        fullName: centralSchema.centralOwnerAccounts.fullName,
        isPrimary: centralSchema.centralOwnerGymLinks.isPrimary,
      })
      .from(centralSchema.centralOwnerGymLinks)
      .innerJoin(
        centralSchema.centralOwnerAccounts,
        eq(centralSchema.centralOwnerGymLinks.ownerAccountId, centralSchema.centralOwnerAccounts.id)
      )
      .where(inArray(centralSchema.centralOwnerGymLinks.gymRegistryId, gymIds));

    for (const row of ownerLinks) {
      const list = ownerMap.get(row.gymRegistryId) ?? [];
      list.push({ ownerId: row.ownerId, fullName: row.fullName, isPrimary: row.isPrimary });
      ownerMap.set(row.gymRegistryId, list);
    }

    const installs = await db
      .select({
        gymRegistryId: centralSchema.centralInstallations.gymRegistryId,
        applicationKey: centralSchema.centralInstallations.applicationKey,
      })
      .from(centralSchema.centralInstallations)
      .where(inArray(centralSchema.centralInstallations.gymRegistryId, gymIds));

    for (const inst of installs) {
      if (!inst.gymRegistryId) continue;
      const entry = installStats.get(inst.gymRegistryId) ?? { count: 0, apps: new Set() };
      entry.count += 1;
      entry.apps.add(inst.applicationKey);
      installStats.set(inst.gymRegistryId, entry);
    }
  }

  return {
    items: gyms.map((g) => {
      const owners = ownerMap.get(g.id) ?? [];
      const primary = owners.find((o) => o.isPrimary) ?? owners[0] ?? null;
      const stats = installStats.get(g.id);

      return {
        id: g.id,
        externalGymId: g.externalGymId,
        gymName: g.gymName,
        city: g.city,
        state: g.state,
        country: g.country,
        status: g.status,
        planTier: g.planTier,
        lastSyncedAt: safeIso(g.lastSyncedAt),
        createdAt: g.createdAt.toISOString(),
        ownerCount: owners.length,
        primaryOwnerName: primary?.fullName ?? null,
        primaryOwnerId: primary?.ownerId ?? null,
        installationCount: stats?.count ?? 0,
        associatedApplications: stats ? Array.from(stats.apps).sort() : [],
      };
    }),
    pagination: {
      limit,
      offset,
      total: Number(countRow?.count ?? 0),
    },
  };
}

export async function getCentralGymById(
  id: string,
  context: { canViewContact: boolean },
  db: CentralDatabase = getCentralDatabase()
) {
  const [gym] = await db
    .select({
      id: centralSchema.centralGymRegistry.id,
      externalGymId: centralSchema.centralGymRegistry.externalGymId,
      gymName: centralSchema.centralGymRegistry.gymName,
      city: centralSchema.centralGymRegistry.city,
      state: centralSchema.centralGymRegistry.state,
      country: centralSchema.centralGymRegistry.country,
      status: centralSchema.centralGymRegistry.status,
      planTier: centralSchema.centralGymRegistry.planTier,
      lastSyncedAt: centralSchema.centralGymRegistry.lastSyncedAt,
      createdAt: centralSchema.centralGymRegistry.createdAt,
      updatedAt: centralSchema.centralGymRegistry.updatedAt,
    })
    .from(centralSchema.centralGymRegistry)
    .where(eq(centralSchema.centralGymRegistry.id, id))
    .limit(1);

  if (!gym) {
    throw AppError.notFound('Gym registry record not found');
  }

  const owners = await db
    .select({
      ownerId: centralSchema.centralOwnerAccounts.id,
      externalOwnerId: centralSchema.centralOwnerAccounts.externalOwnerId,
      fullName: centralSchema.centralOwnerAccounts.fullName,
      email: centralSchema.centralOwnerAccounts.email,
      accountStatus: centralSchema.centralOwnerAccounts.accountStatus,
      relationshipRole: centralSchema.centralOwnerGymLinks.relationshipRole,
      isPrimary: centralSchema.centralOwnerGymLinks.isPrimary,
      linkedAt: centralSchema.centralOwnerGymLinks.createdAt,
    })
    .from(centralSchema.centralOwnerGymLinks)
    .innerJoin(
      centralSchema.centralOwnerAccounts,
      eq(centralSchema.centralOwnerGymLinks.ownerAccountId, centralSchema.centralOwnerAccounts.id)
    )
    .where(eq(centralSchema.centralOwnerGymLinks.gymRegistryId, gym.id))
    .orderBy(desc(centralSchema.centralOwnerGymLinks.isPrimary), asc(centralSchema.centralOwnerAccounts.fullName));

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
    .where(eq(centralSchema.centralInstallations.gymRegistryId, gym.id))
    .orderBy(desc(centralSchema.centralInstallations.lastHeartbeatAt))
    .limit(50);

  return {
    gym: {
      ...gym,
      lastSyncedAt: safeIso(gym.lastSyncedAt),
      createdAt: gym.createdAt.toISOString(),
      updatedAt: gym.updatedAt.toISOString(),
    },
    owners: owners.map((o) => ({
      ownerId: o.ownerId,
      externalOwnerId: o.externalOwnerId,
      fullName: o.fullName,
      email: context.canViewContact ? o.email : maskOwnerEmail(o.email),
      emailMasked: !context.canViewContact,
      accountStatus: o.accountStatus,
      relationshipRole: o.relationshipRole,
      isPrimary: o.isPrimary,
      linkedAt: o.linkedAt.toISOString(),
    })),
    installations: installations.map((i) => ({
      id: i.id,
      installationId: i.installationId,
      applicationKey: i.applicationKey,
      platform: i.platform,
      appVersion: i.appVersion,
      releaseTrack: i.releaseTrack,
      classification:
        i.isTestInstallation === false && i.releaseTrack === 'PRODUCTION' ? 'PRODUCTION' : 'TEST',
      status: i.status,
      installedAt: i.installedAt.toISOString(),
      lastHeartbeatAt: i.lastHeartbeatAt.toISOString(),
    })),
  };
}
