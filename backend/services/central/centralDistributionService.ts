/**
 * GymDeck Central — Phase D6: Distribution Centre & Secure Campaign Delivery Service
 *
 * Implements:
 * - Asymmetric Ed25519 manifest signing & public-key rotation/revocation
 * - Controlled distribution lifecycle (DRAFT -> SCHEDULED -> ACTIVE -> PAUSED -> REVOKED/EXPIRED)
 * - Installation-authenticated manifest delivery with semver, platform, release-track & env isolation
 * - GYMDECK_PROMOTIONAL consent enforcement
 * - Idempotent, timestamp-bounded delivery acknowledgement ingestion
 */

import * as crypto from 'crypto';
import { and, desc, eq, gt, ilike, inArray, isNull, or, sql } from 'drizzle-orm';
import { AppError } from '../../shared/errors';
import { getCentralDatabase } from '../../shared/central-database';
import {
  centralAdCampaigns,
  centralAdCreatives,
  centralCampaignDeliveryEvents,
  centralCampaignDistributions,
  centralConsentRecords,
  centralDistributionLifecycleEvents,
  centralDistributionSigningKeys,
  centralInstallationCredentials,
  centralInstallationEnrollmentTokens,
  centralInstallationRequestNonces,
  centralInstallations,
} from '../../shared/central-database/schema';
import { compareSemver } from './centralPromoService';
import { recordCentralAuditLog } from './centralAuditService';

export const DISTRIBUTION_STATUSES = [
  'DRAFT',
  'SCHEDULED',
  'ACTIVE',
  'PAUSED',
  'REVOKED',
  'EXPIRED',
] as const;

export type DistributionStatus = (typeof DISTRIBUTION_STATUSES)[number];

export const DISTRIBUTION_EVENT_TYPES = [
  'MANIFEST_FETCHED',
  'MANIFEST_VERIFIED',
  'CAMPAIGN_RECEIVED',
  'CREATIVE_FETCHED',
  'CREATIVE_FETCH_FAILED',
  'CAMPAIGN_RENDERED',
  'IMPRESSION_RECORDED',
  'CTA_CLICKED',
  'CAMPAIGN_DISMISSED',
] as const;

export type DistributionEventType = (typeof DISTRIBUTION_EVENT_TYPES)[number];

const VALID_DIST_TRANSITIONS: Record<DistributionStatus, readonly DistributionStatus[]> = {
  DRAFT: ['SCHEDULED', 'ACTIVE', 'REVOKED'],
  SCHEDULED: ['ACTIVE', 'PAUSED', 'REVOKED', 'EXPIRED'],
  ACTIVE: ['PAUSED', 'REVOKED', 'EXPIRED'],
  PAUSED: ['ACTIVE', 'SCHEDULED', 'REVOKED'],
  REVOKED: [],
  EXPIRED: [],
};

export interface DistributionActor {
  adminUserId: string;
  email: string;
  roleKey: string;
  requestId?: string | null;
  ipAddress?: string | null;
}

export interface SignedDistributionManifestPayload {
  schemaVersion: 2;
  algorithm: 'Ed25519';
  kid: string;
  manifestVersion: number;
  issuedAt: string;
  validUntil: string;
  environment: 'PRODUCTION' | 'TEST';
  applicationKey: 'DESKTOP' | 'OWNER_MOBILE' | 'MEMBER_MOBILE';
  platform: 'WINDOWS' | 'MACOS' | 'LINUX' | 'ANDROID' | 'IOS';
  appVersion: string;
  releaseTrack: string | null;
  campaigns: Array<{
    distributionId: string;
    campaignId: string;
    campaignKey: string;
    priority: number;
    consentPurpose: 'GYMDECK_PROMOTIONAL';
    creative: {
      id: string;
      headline: string;
      bodyCopy: string | null;
      ctaLabel: string | null;
      ctaTargetUrl: string | null;
      mediaUrl: string | null;
    };
  }>;
}

export interface SignedDistributionManifestEnvelope {
  payload: SignedDistributionManifestPayload;
  signature: string;
}

export function canonicalizeJsonJcs(value: unknown): string {
  if (value === null || typeof value !== 'object') {
    return JSON.stringify(value);
  }
  if (Array.isArray(value)) {
    return '[' + value.map((item) => canonicalizeJsonJcs(item)).join(',') + ']';
  }
  const obj = value as Record<string, unknown>;
  const keys = Object.keys(obj)
    .filter((k) => obj[k] !== undefined)
    .sort();
  return (
    '{' +
    keys.map((k) => JSON.stringify(k) + ':' + canonicalizeJsonJcs(obj[k])).join(',') +
    '}'
  );
}

export function canonicalizeManifestPayload(payload: SignedDistributionManifestPayload): string {
  return canonicalizeJsonJcs(payload);
}

export function signEd25519Manifest(
  payload: SignedDistributionManifestPayload,
  privateKeyPem: string
): SignedDistributionManifestEnvelope {
  const canonical = canonicalizeManifestPayload(payload);
  const sig = crypto.sign(null, Buffer.from(canonical, 'utf8'), privateKeyPem);
  return {
    payload,
    signature: sig.toString('base64url'),
  };
}

export function verifyEd25519ManifestSignature(
  envelope: SignedDistributionManifestEnvelope,
  publicKeyPem: string
): boolean {
  try {
    const canonical = canonicalizeManifestPayload(envelope.payload);
    const sigBuf = Buffer.from(envelope.signature, 'base64url');
    return crypto.verify(null, Buffer.from(canonical, 'utf8'), publicKeyPem, sigBuf);
  } catch {
    return false;
  }
}

export function getActiveSigningKeyConfig(): { kid: string; privateKeyPem: string } {
  const kid = process.env.CENTRAL_DISTRIBUTION_ED25519_KID?.trim();
  const privateKeyPem = process.env.CENTRAL_DISTRIBUTION_ED25519_PRIVATE_KEY?.replace(/\\n/g, '\n').trim();
  if (!kid || !privateKeyPem) {
    throw AppError.internal(
      'Distribution Ed25519 signing key is not configured; failing closed'
    );
  }
  return { kid, privateKeyPem };
}

export async function listPublicSigningKeys() {
  const db = getCentralDatabase();
  return db
    .select({
      id: centralDistributionSigningKeys.id,
      kid: centralDistributionSigningKeys.kid,
      algorithm: centralDistributionSigningKeys.algorithm,
      publicKeyPem: centralDistributionSigningKeys.publicKeyPem,
      status: centralDistributionSigningKeys.status,
      validFrom: centralDistributionSigningKeys.validFrom,
      validUntil: centralDistributionSigningKeys.validUntil,
      revokedAt: centralDistributionSigningKeys.revokedAt,
      createdAt: centralDistributionSigningKeys.createdAt,
    })
    .from(centralDistributionSigningKeys)
    .orderBy(desc(centralDistributionSigningKeys.createdAt));
}

export async function registerPublicSigningKey(
  input: { kid: string; publicKeyPem: string; validUntil?: string | null },
  actor: DistributionActor
) {
  const db = getCentralDatabase();
  const [row] = await db
    .insert(centralDistributionSigningKeys)
    .values({
      kid: input.kid.trim(),
      algorithm: 'Ed25519',
      publicKeyPem: input.publicKeyPem.trim(),
      status: 'ACTIVE',
      validUntil: input.validUntil ? new Date(input.validUntil) : null,
      createdByAdminId: actor.adminUserId,
    })
    .returning();

  await recordCentralAuditLog({
    actorAdminId: actor.adminUserId,
    actorEmail: actor.email,
    actorRoleKey: actor.roleKey,
    action: 'CENTRAL_DISTRIBUTION_KEY_REGISTERED',
    resourceType: 'CENTRAL_DISTRIBUTION_KEY',
    resourceId: row!.id,
    outcome: 'SUCCESS',
    requestId: actor.requestId ?? null,
    ipAddress: actor.ipAddress ?? null,
    metadata: { kid: row!.kid, algorithm: 'Ed25519' },
  });

  return row!;
}

export async function revokePublicSigningKey(kid: string, actor: DistributionActor) {
  const db = getCentralDatabase();
  const [updated] = await db
    .update(centralDistributionSigningKeys)
    .set({ status: 'REVOKED', revokedAt: new Date() })
    .where(eq(centralDistributionSigningKeys.kid, kid))
    .returning();

  if (!updated) {
    throw AppError.notFound('Signing key not found');
  }

  await recordCentralAuditLog({
    actorAdminId: actor.adminUserId,
    actorEmail: actor.email,
    actorRoleKey: actor.roleKey,
    action: 'CENTRAL_DISTRIBUTION_KEY_REVOKED',
    resourceType: 'CENTRAL_DISTRIBUTION_KEY',
    resourceId: updated.id,
    outcome: 'SUCCESS',
    requestId: actor.requestId ?? null,
    ipAddress: actor.ipAddress ?? null,
    metadata: { kid: updated.kid },
  });

  return updated;
}

export async function verifyManifestWithKeyRegistry(
  envelope: SignedDistributionManifestEnvelope
): Promise<{ valid: boolean; reason?: string }> {
  const db = getCentralDatabase();
  const now = new Date();
  if (new Date(envelope.payload.validUntil) <= now) {
    return { valid: false, reason: 'MANIFEST_EXPIRED' };
  }

  const [keyRow] = await db
    .select()
    .from(centralDistributionSigningKeys)
    .where(eq(centralDistributionSigningKeys.kid, envelope.payload.kid))
    .limit(1);

  if (!keyRow) {
    return { valid: false, reason: 'UNKNOWN_SIGNING_KEY' };
  }
  if (keyRow.status === 'REVOKED' || keyRow.revokedAt) {
    return { valid: false, reason: 'REVOKED_SIGNING_KEY' };
  }
  if (keyRow.validUntil && keyRow.validUntil <= now) {
    return { valid: false, reason: 'EXPIRED_SIGNING_KEY' };
  }

  const sigValid = verifyEd25519ManifestSignature(envelope, keyRow.publicKeyPem);
  return sigValid ? { valid: true } : { valid: false, reason: 'INVALID_SIGNATURE' };
}

export async function getCentralDistributionsSummary() {
  const db = getCentralDatabase();

  const distStatusRows = await db
    .select({
      status: centralCampaignDistributions.status,
      count: sql<number>`count(*)::int`,
    })
    .from(centralCampaignDistributions)
    .groupBy(centralCampaignDistributions.status);

  const byStatus: Record<string, number> = {
    DRAFT: 0,
    SCHEDULED: 0,
    ACTIVE: 0,
    PAUSED: 0,
    REVOKED: 0,
    EXPIRED: 0,
  };
  let totalDistributions = 0;
  for (const r of distStatusRows) {
    byStatus[r.status] = r.count;
    totalDistributions += r.count;
  }

  const [eligibleCampaignsRow] = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(centralAdCampaigns)
    .where(inArray(centralAdCampaigns.status, ['APPROVED', 'SCHEDULED', 'PUBLISHED']));

  const eventRows = await db
    .select({
      eventType: centralCampaignDeliveryEvents.eventType,
      count: sql<number>`count(*)::int`,
    })
    .from(centralCampaignDeliveryEvents)
    .groupBy(centralCampaignDeliveryEvents.eventType);

  const eventCounts: Record<string, number> = {};
  for (const r of eventRows) {
    eventCounts[r.eventType] = r.count;
  }

  return {
    totalDistributions,
    eligibleCampaignsCount: eligibleCampaignsRow?.count ?? 0,
    byStatus,
    telemetryCounts: eventCounts,
  };
}

export async function listCentralDistributions(filter: {
  search?: string;
  campaignId?: string;
  applicationKey?: string;
  platform?: string;
  releaseTrack?: string;
  status?: DistributionStatus;
  limit?: number;
  offset?: number;
} = {}) {
  const db = getCentralDatabase();
  const limit = Math.min(Math.max(filter.limit ?? 25, 1), 100);
  const offset = Math.max(filter.offset ?? 0, 0);

  const conditions = [];
  if (filter.campaignId) conditions.push(eq(centralCampaignDistributions.campaignId, filter.campaignId));
  if (filter.applicationKey) conditions.push(eq(centralCampaignDistributions.applicationKey, filter.applicationKey));
  if (filter.releaseTrack) conditions.push(eq(centralCampaignDistributions.releaseTrack, filter.releaseTrack));
  if (filter.status) conditions.push(eq(centralCampaignDistributions.status, filter.status));
  if (filter.platform) {
    conditions.push(
      sql`${centralCampaignDistributions.platforms} @> ${JSON.stringify([filter.platform])}::jsonb`
    );
  }
  if (filter.search) {
    const q = `%${filter.search.trim()}%`;
    conditions.push(
      or(
        ilike(centralAdCampaigns.name, q),
        ilike(centralAdCampaigns.campaignKey, q),
        ilike(centralCampaignDistributions.placementKey, q)
      )!
    );
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  const [countRow] = await db
    .select({ total: sql<number>`count(*)::int` })
    .from(centralCampaignDistributions)
    .innerJoin(centralAdCampaigns, eq(centralCampaignDistributions.campaignId, centralAdCampaigns.id))
    .where(whereClause);

  const items = await db
    .select({
      id: centralCampaignDistributions.id,
      campaignId: centralCampaignDistributions.campaignId,
      campaignKey: centralAdCampaigns.campaignKey,
      campaignName: centralAdCampaigns.name,
      campaignStatus: centralAdCampaigns.status,
      applicationKey: centralCampaignDistributions.applicationKey,
      placementKey: centralCampaignDistributions.placementKey,
      platforms: centralCampaignDistributions.platforms,
      minAppVersion: centralCampaignDistributions.minAppVersion,
      maxAppVersion: centralCampaignDistributions.maxAppVersion,
      releaseTrack: centralCampaignDistributions.releaseTrack,
      environment: centralCampaignDistributions.environment,
      status: centralCampaignDistributions.status,
      manifestVersion: centralCampaignDistributions.manifestVersion,
      signingKeyId: centralCampaignDistributions.signingKeyId,
      startsAt: centralCampaignDistributions.startsAt,
      endsAt: centralCampaignDistributions.endsAt,
      createdAt: centralCampaignDistributions.createdAt,
      updatedAt: centralCampaignDistributions.updatedAt,
    })
    .from(centralCampaignDistributions)
    .innerJoin(centralAdCampaigns, eq(centralCampaignDistributions.campaignId, centralAdCampaigns.id))
    .where(whereClause)
    .orderBy(desc(centralCampaignDistributions.updatedAt))
    .limit(limit)
    .offset(offset);

  return {
    items,
    pagination: { total: countRow?.total ?? 0, limit, offset },
  };
}

export async function getCentralDistributionById(distributionId: string) {
  const db = getCentralDatabase();
  const [row] = await db
    .select({
      distribution: centralCampaignDistributions,
      campaign: centralAdCampaigns,
    })
    .from(centralCampaignDistributions)
    .innerJoin(centralAdCampaigns, eq(centralCampaignDistributions.campaignId, centralAdCampaigns.id))
    .where(eq(centralCampaignDistributions.id, distributionId))
    .limit(1);

  if (!row) {
    throw AppError.notFound('Distribution not found');
  }

  const lifecycleHistory = await db
    .select()
    .from(centralDistributionLifecycleEvents)
    .where(eq(centralDistributionLifecycleEvents.distributionId, distributionId))
    .orderBy(desc(centralDistributionLifecycleEvents.occurredAt));

  return {
    ...row.distribution,
    campaignKey: row.campaign.campaignKey,
    campaignName: row.campaign.name,
    campaignStatus: row.campaign.status,
    lifecycleHistory,
  };
}

export async function createCentralDistribution(
  input: {
    campaignId: string;
    applicationKey: 'DESKTOP' | 'OWNER_MOBILE' | 'MEMBER_MOBILE';
    placementKey?: string;
    platforms: Array<'WINDOWS' | 'MACOS' | 'LINUX' | 'ANDROID' | 'IOS'>;
    minAppVersion?: string | null;
    maxAppVersion?: string | null;
    releaseTrack?: string | null;
    environment?: 'PRODUCTION' | 'TEST';
    startsAt?: string | null;
    endsAt?: string | null;
  },
  actor: DistributionActor
) {
  const db = getCentralDatabase();
  const [campaign] = await db
    .select()
    .from(centralAdCampaigns)
    .where(eq(centralAdCampaigns.id, input.campaignId))
    .limit(1);

  if (!campaign) {
    throw AppError.notFound('Campaign not found');
  }
  if (!['APPROVED', 'SCHEDULED', 'PUBLISHED'].includes(campaign.status)) {
    throw AppError.conflict(
      `Campaign must be APPROVED, SCHEDULED, or PUBLISHED before creating a distribution (current: ${campaign.status})`
    );
  }

  const [created] = await db
    .insert(centralCampaignDistributions)
    .values({
      campaignId: input.campaignId,
      applicationKey: input.applicationKey,
      placementKey: input.placementKey ?? 'STUDIO_DEFAULT',
      platforms: input.platforms,
      minAppVersion: input.minAppVersion ?? null,
      maxAppVersion: input.maxAppVersion ?? null,
      releaseTrack: input.releaseTrack ?? null,
      environment: input.environment ?? 'PRODUCTION',
      startsAt: input.startsAt ? new Date(input.startsAt) : null,
      endsAt: input.endsAt ? new Date(input.endsAt) : null,
      status: 'DRAFT',
      manifestVersion: 1,
      createdByAdminId: actor.adminUserId,
    })
    .returning();

  await db.insert(centralDistributionLifecycleEvents).values({
    distributionId: created!.id,
    fromStatus: null,
    toStatus: 'DRAFT',
    actorAdminId: actor.adminUserId,
    actorEmail: actor.email,
    actorRoleKey: actor.roleKey,
    note: 'Distribution created in DRAFT',
  });

  await recordCentralAuditLog({
    actorAdminId: actor.adminUserId,
    actorEmail: actor.email,
    actorRoleKey: actor.roleKey,
    action: 'CENTRAL_DISTRIBUTION_CREATED',
    resourceType: 'CENTRAL_CAMPAIGN_DISTRIBUTION',
    resourceId: created!.id,
    outcome: 'SUCCESS',
    requestId: actor.requestId ?? null,
    ipAddress: actor.ipAddress ?? null,
    metadata: { campaignId: input.campaignId, applicationKey: input.applicationKey },
  });

  return getCentralDistributionById(created!.id);
}

export async function transitionCentralDistribution(
  distributionId: string,
  targetStatus: DistributionStatus,
  actor: DistributionActor,
  options?: { note?: string; startsAt?: string; endsAt?: string }
) {
  const db = getCentralDatabase();
  const existing = await getCentralDistributionById(distributionId);
  const currentStatus = existing.status as DistributionStatus;

  const allowed = VALID_DIST_TRANSITIONS[currentStatus] ?? [];
  if (!allowed.includes(targetStatus)) {
    throw AppError.conflict(
      `Invalid distribution lifecycle transition from ${currentStatus} to ${targetStatus}`
    );
  }

  const now = new Date();
  const updates: Record<string, unknown> = {
    status: targetStatus,
    manifestVersion: existing.manifestVersion + 1,
    updatedAt: now,
  };

  if (targetStatus === 'SCHEDULED') {
    if (options?.startsAt) updates.startsAt = new Date(options.startsAt);
    if (options?.endsAt) updates.endsAt = new Date(options.endsAt);
  } else if (targetStatus === 'ACTIVE') {
    updates.activatedByAdminId = actor.adminUserId;
    updates.activatedAt = now;
  } else if (targetStatus === 'PAUSED') {
    updates.pausedByAdminId = actor.adminUserId;
    updates.pausedAt = now;
  } else if (targetStatus === 'REVOKED') {
    updates.revokedByAdminId = actor.adminUserId;
    updates.revokedAt = now;
    updates.revokeReason = options?.note ?? 'Revoked by administrator';
  }

  await db
    .update(centralCampaignDistributions)
    .set(updates)
    .where(eq(centralCampaignDistributions.id, distributionId));

  await db.insert(centralDistributionLifecycleEvents).values({
    distributionId,
    fromStatus: currentStatus,
    toStatus: targetStatus,
    actorAdminId: actor.adminUserId,
    actorEmail: actor.email,
    actorRoleKey: actor.roleKey,
    note: options?.note ?? null,
  });

  await recordCentralAuditLog({
    actorAdminId: actor.adminUserId,
    actorEmail: actor.email,
    actorRoleKey: actor.roleKey,
    action: `CENTRAL_DISTRIBUTION_${targetStatus}`,
    resourceType: 'CENTRAL_CAMPAIGN_DISTRIBUTION',
    resourceId: distributionId,
    outcome: 'SUCCESS',
    requestId: actor.requestId ?? null,
    ipAddress: actor.ipAddress ?? null,
    metadata: { fromStatus: currentStatus, toStatus: targetStatus },
  });

  return getCentralDistributionById(distributionId);
}

export async function generateSignedManifestForInstallation(params: {
  installationId: string;
  applicationKey: 'DESKTOP' | 'OWNER_MOBILE' | 'MEMBER_MOBILE';
  platform: 'WINDOWS' | 'MACOS' | 'LINUX' | 'ANDROID' | 'IOS';
  appVersion: string;
  releaseTrack?: string | null;
}) {
  const db = getCentralDatabase();

  const [installation] = await db
    .select()
    .from(centralInstallations)
    .where(eq(centralInstallations.installationId, params.installationId))
    .limit(1);

  if (!installation) {
    throw AppError.unauthorized('Installation is not registered');
  }
  if (installation.status !== 'ACTIVE') {
    throw AppError.forbidden(`Installation is not active (status: ${installation.status})`);
  }
  if (installation.applicationKey !== params.applicationKey) {
    throw AppError.forbidden('Installation applicationKey mismatch');
  }

  const env: 'PRODUCTION' | 'TEST' = installation.isTestInstallation ? 'TEST' : 'PRODUCTION';
  const now = new Date();

  // Enforce GYMDECK_PROMOTIONAL = GRANTED consent eligibility
  const [consentRow] = await db
    .select({ grantedCount: sql<number>`count(*)::int` })
    .from(centralConsentRecords)
    .where(
      and(
        eq(centralConsentRecords.purpose, 'GYMDECK_PROMOTIONAL'),
        eq(centralConsentRecords.status, 'GRANTED')
      )
    );

  const hasGrantedConsent = (consentRow?.grantedCount ?? 0) > 0;

  const eligibleCampaigns: SignedDistributionManifestPayload['campaigns'] = [];
  let maxManifestVersion = 1;

  if (hasGrantedConsent) {
    const rows = await db
      .select({
        dist: centralCampaignDistributions,
        campaign: centralAdCampaigns,
        creative: centralAdCreatives,
      })
      .from(centralCampaignDistributions)
      .innerJoin(centralAdCampaigns, eq(centralCampaignDistributions.campaignId, centralAdCampaigns.id))
      .innerJoin(centralAdCreatives, eq(centralAdCampaigns.creativeId, centralAdCreatives.id))
      .where(
        and(
          eq(centralCampaignDistributions.status, 'ACTIVE'),
          eq(centralCampaignDistributions.applicationKey, params.applicationKey),
          eq(centralCampaignDistributions.environment, env),
          inArray(centralAdCampaigns.status, ['APPROVED', 'SCHEDULED', 'PUBLISHED'])
        )
      );

    for (const { dist, campaign, creative } of rows) {
      if (dist.startsAt && dist.startsAt > now) continue;
      if (dist.endsAt && dist.endsAt <= now) continue;
      if (dist.platforms.length > 0 && !dist.platforms.includes(params.platform)) continue;
      if (dist.releaseTrack && params.releaseTrack && dist.releaseTrack !== params.releaseTrack) continue;
      if (dist.minAppVersion && compareSemver(params.appVersion, dist.minAppVersion) < 0) continue;
      if (dist.maxAppVersion && compareSemver(params.appVersion, dist.maxAppVersion) > 0) continue;

      if (dist.manifestVersion > maxManifestVersion) {
        maxManifestVersion = dist.manifestVersion;
      }

      eligibleCampaigns.push({
        distributionId: dist.id,
        campaignId: campaign.id,
        campaignKey: campaign.campaignKey,
        priority: campaign.priority,
        consentPurpose: 'GYMDECK_PROMOTIONAL',
        creative: {
          id: creative.id,
          headline: creative.headline,
          bodyCopy: creative.bodyCopy,
          ctaLabel: creative.ctaLabel,
          ctaTargetUrl: creative.ctaTargetUrl,
          mediaUrl: creative.mediaUrl,
        },
      });
    }
  }

  const { kid, privateKeyPem } = getActiveSigningKeyConfig();
  const validUntil = new Date(now.getTime() + 15 * 60 * 1000);

  const payload: SignedDistributionManifestPayload = {
    schemaVersion: 2,
    algorithm: 'Ed25519',
    kid,
    manifestVersion: maxManifestVersion,
    issuedAt: now.toISOString(),
    validUntil: validUntil.toISOString(),
    environment: env,
    applicationKey: params.applicationKey,
    platform: params.platform,
    appVersion: params.appVersion,
    releaseTrack: params.releaseTrack ?? null,
    campaigns: eligibleCampaigns.sort((a, b) => a.priority - b.priority),
  };

  return signEd25519Manifest(payload, privateKeyPem);
}

export async function recordDistributionAcknowledgementEvents(
  installationId: string,
  events: Array<{
    eventId: string;
    campaignId: string;
    applicationKey: 'DESKTOP' | 'OWNER_MOBILE' | 'MEMBER_MOBILE';
    placementKey: string;
    platform: 'WINDOWS' | 'MACOS' | 'LINUX' | 'ANDROID' | 'IOS';
    appVersion: string;
    eventType: DistributionEventType;
    occurredAt: string;
  }>
) {
  const db = getCentralDatabase();

  const [installation] = await db
    .select()
    .from(centralInstallations)
    .where(eq(centralInstallations.installationId, installationId))
    .limit(1);

  if (!installation || installation.status !== 'ACTIVE') {
    throw AppError.unauthorized('Active installation required for acknowledgement events');
  }

  const now = Date.now();
  const maxFutureMs = 5 * 60 * 1000;
  const maxPastMs = 7 * 24 * 60 * 60 * 1000;

  let accepted = 0;
  let deduplicated = 0;

  for (const ev of events) {
    const ts = new Date(ev.occurredAt).getTime();
    if (!Number.isFinite(ts) || ts > now + maxFutureMs || ts < now - maxPastMs) {
      throw AppError.validation('Event occurredAt timestamp out of allowed bounds', {
        occurredAt: ['Timestamp must be within 7 days past and 5 minutes future'],
      });
    }

    const res = await db
      .insert(centralCampaignDeliveryEvents)
      .values({
        eventId: ev.eventId,
        campaignId: ev.campaignId,
        applicationKey: ev.applicationKey,
        placementKey: ev.placementKey,
        installationId,
        platform: ev.platform,
        appVersion: ev.appVersion,
        eventType: ev.eventType,
        metadata: { environment: installation.isTestInstallation ? 'TEST' : 'PRODUCTION' },
        occurredAt: new Date(ev.occurredAt),
      })
      .onConflictDoNothing({ target: centralCampaignDeliveryEvents.eventId })
      .returning({ id: centralCampaignDeliveryEvents.id });

    if (res.length > 0) accepted += 1;
    else deduplicated += 1;
  }

  return { accepted, deduplicated };
}

export async function enrollInstallationCredential(params: {
  installationId: string;
  credentialKid: string;
  publicKeyPem: string;
}) {
  const db = getCentralDatabase();
  const normalizedPem = params.publicKeyPem.trim();

  const [installation] = await db
    .select()
    .from(centralInstallations)
    .where(eq(centralInstallations.installationId, params.installationId))
    .limit(1);

  if (!installation) {
    throw AppError.notFound('Installation is not registered');
  }
  if (installation.status === 'REVOKED') {
    throw AppError.forbidden('Revoked installation cannot enroll or re-enroll credentials');
  }

  const [existing] = await db
    .select()
    .from(centralInstallationCredentials)
    .where(
      and(
        eq(centralInstallationCredentials.installationId, params.installationId),
        eq(centralInstallationCredentials.credentialKid, params.credentialKid)
      )
    )
    .limit(1);

  if (existing) {
    if (existing.status === 'REVOKED') {
      throw AppError.forbidden('Revoked credential kid cannot be re-enrolled');
    }
    if (existing.publicKeyPem.trim() !== normalizedPem) {
      throw AppError.conflict(
        'Installation-ID takeover rejected: credentialKid already bound to a different public key'
      );
    }
    return existing;
  }

  const [row] = await db
    .insert(centralInstallationCredentials)
    .values({
      installationId: params.installationId,
      credentialKid: params.credentialKid,
      publicKeyPem: normalizedPem,
      status: 'ACTIVE',
    })
    .returning();
  return row!;
}

export async function revokeInstallationCredential(
  installationId: string,
  credentialKid: string
) {
  const db = getCentralDatabase();
  const [updated] = await db
    .update(centralInstallationCredentials)
    .set({ status: 'REVOKED', revokedAt: new Date() })
    .where(
      and(
        eq(centralInstallationCredentials.installationId, installationId),
        eq(centralInstallationCredentials.credentialKid, credentialKid)
      )
    )
    .returning();
  if (!updated) {
    throw AppError.notFound('Installation credential not found');
  }
  return updated;
}

export function buildInstallationAuthSigningString(params: {
  method: string;
  path: string;
  installationId: string;
  kid: string;
  timestamp: string;
  nonce: string;
}): string {
  return [
    params.method.toUpperCase(),
    params.path,
    params.installationId,
    params.kid,
    params.timestamp,
    params.nonce,
  ].join('\n');
}

export function buildInstallationAuthSigningStringV2(params: {
  method: string;
  path: string;
  canonicalQuery: string;
  installationId: string;
  kid: string;
  timestamp: string;
  nonce: string;
  contentSha256: string;
}): string {
  return [
    'v2',
    params.method.toUpperCase(),
    params.path,
    params.canonicalQuery,
    params.installationId,
    params.kid,
    params.timestamp,
    params.nonce,
    params.contentSha256,
  ].join('\n');
}

export async function verifyInstallationPossession(params: {
  authVersion?: string;
  minRequiredAuthVersion?: 'v1' | 'v2';
  method: string;
  path: string;
  canonicalQuery?: string;
  contentSha256?: string;
  installationId?: string;
  kid?: string;
  timestamp?: string;
  nonce?: string;
  signature?: string;
}) {
  const { installationId, kid, timestamp, nonce, signature } = params;
  if (!installationId || !kid || !timestamp || !nonce || !signature) {
    throw AppError.unauthorized('Missing installation cryptographic authentication headers');
  }

  if (params.minRequiredAuthVersion === 'v2' && params.authVersion !== 'v2') {
    throw AppError.unauthorized('Protocol downgrade rejected: v2 request signing is required');
  }

  const tsMs = Date.parse(timestamp);
  const nowMs = Date.now();
  if (!Number.isFinite(tsMs) || Math.abs(nowMs - tsMs) > 5 * 60 * 1000) {
    throw AppError.unauthorized('Installation request timestamp outside allowed 5-minute skew');
  }

  const db = getCentralDatabase();

  const [cred] = await db
    .select()
    .from(centralInstallationCredentials)
    .where(
      and(
        eq(centralInstallationCredentials.installationId, installationId),
        eq(centralInstallationCredentials.credentialKid, kid),
        eq(centralInstallationCredentials.status, 'ACTIVE')
      )
    )
    .limit(1);

  if (!cred) {
    throw AppError.unauthorized('Unknown or revoked installation credential');
  }

  const signingString =
    params.authVersion === 'v2'
      ? buildInstallationAuthSigningStringV2({
          method: params.method,
          path: params.path,
          canonicalQuery: params.canonicalQuery ?? '',
          installationId,
          kid,
          timestamp,
          nonce,
          contentSha256:
            params.contentSha256 ??
            crypto.createHash('sha256').update('').digest('hex'),
        })
      : buildInstallationAuthSigningString({
          method: params.method,
          path: params.path,
          installationId,
          kid,
          timestamp,
          nonce,
        });

  let sigValid = false;
  try {
    sigValid = crypto.verify(
      null,
      Buffer.from(signingString, 'utf8'),
      cred.publicKeyPem,
      Buffer.from(signature, 'base64url')
    );
  } catch {
    sigValid = false;
  }

  if (!sigValid) {
    throw AppError.unauthorized('Invalid installation possession signature');
  }

  // Replay protection: insert nonce; unique violation => replayed request
  const inserted = await db
    .insert(centralInstallationRequestNonces)
    .values({
      installationId,
      nonce,
      expiresAt: new Date(nowMs + 10 * 60 * 1000),
    })
    .onConflictDoNothing({
      target: [
        centralInstallationRequestNonces.installationId,
        centralInstallationRequestNonces.nonce,
      ],
    })
    .returning({ id: centralInstallationRequestNonces.id });

  if (inserted.length === 0) {
    throw AppError.unauthorized('Replayed installation request nonce rejected');
  }

  return { installationId, kid };
}

export async function issueInstallationEnrollmentToken(
  params: {
    installationId: string;
    credentialKid: string;
    publicKeySha256: string;
    ttlSeconds?: number;
  },
  actor: DistributionActor
) {
  const db = getCentralDatabase();
  const [installation] = await db
    .select()
    .from(centralInstallations)
    .where(eq(centralInstallations.installationId, params.installationId))
    .limit(1);

  if (!installation) {
    throw AppError.notFound('Installation is not registered');
  }
  if (installation.status === 'REVOKED') {
    throw AppError.forbidden('Revoked installation cannot be issued an enrollment token');
  }

  const rawToken = crypto.randomBytes(32).toString('base64url');
  const tokenHash = crypto.createHash('sha256').update(rawToken).digest('hex');
  const expiresAt = new Date(Date.now() + (params.ttlSeconds ?? 600) * 1000);

  const [row] = await db
    .insert(centralInstallationEnrollmentTokens)
    .values({
      installationId: params.installationId,
      credentialKid: params.credentialKid,
      publicKeySha256: params.publicKeySha256.toLowerCase(),
      tokenHash,
      issuedByAdminId: actor.adminUserId,
      expiresAt,
    })
    .returning({ id: centralInstallationEnrollmentTokens.id, expiresAt: centralInstallationEnrollmentTokens.expiresAt });

  await recordCentralAuditLog({
    actorAdminId: actor.adminUserId,
    actorEmail: actor.email,
    actorRoleKey: actor.roleKey,
    action: 'CENTRAL_ENROLLMENT_TOKEN_ISSUED',
    resourceType: 'CENTRAL_INSTALLATION',
    resourceId: installation.id,
    outcome: 'SUCCESS',
    requestId: actor.requestId ?? null,
    ipAddress: actor.ipAddress ?? null,
    metadata: { installationId: params.installationId, credentialKid: params.credentialKid },
  });

  return { tokenId: row!.id, enrollmentToken: rawToken, expiresAt: row!.expiresAt };
}

export async function enrollWithSingleUseToken(params: {
  installationId: string;
  credentialKid: string;
  publicKeyPem: string;
  enrollmentToken: string;
}) {
  const db = getCentralDatabase();
  const normalizedPem = params.publicKeyPem.trim();
  const pubSha256 = crypto.createHash('sha256').update(normalizedPem, 'utf8').digest('hex');
  const tokenHash = crypto.createHash('sha256').update(params.enrollmentToken, 'utf8').digest('hex');

  const consumed = await db
    .update(centralInstallationEnrollmentTokens)
    .set({ consumedAt: new Date() })
    .where(
      and(
        eq(centralInstallationEnrollmentTokens.tokenHash, tokenHash),
        eq(centralInstallationEnrollmentTokens.installationId, params.installationId),
        eq(centralInstallationEnrollmentTokens.credentialKid, params.credentialKid),
        eq(centralInstallationEnrollmentTokens.publicKeySha256, pubSha256),
        isNull(centralInstallationEnrollmentTokens.consumedAt),
        gt(centralInstallationEnrollmentTokens.expiresAt, new Date())
      )
    )
    .returning({ id: centralInstallationEnrollmentTokens.id });

  if (consumed.length === 0) {
    throw AppError.unauthorized('Invalid, expired, replayed, or mismatched enrollment token');
  }

  return enrollInstallationCredential({
    installationId: params.installationId,
    credentialKid: params.credentialKid,
    publicKeyPem: normalizedPem,
  });
}
