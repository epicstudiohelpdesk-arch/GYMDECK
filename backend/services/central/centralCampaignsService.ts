/**
 * GymDeck Central — Phase D5: Advertisement Studio Service
 *
 * Manages internal promotional campaigns, creative metadata, CTA/asset security,
 * strict server-side lifecycle transitions, consent-purpose eligibility, and
 * immutable lifecycle + audit logging.
 *
 * Does NOT deliver campaigns to client apps or fabricate delivery metrics.
 */

import { and, desc, asc, eq, gte, ilike, inArray, lte, or, sql } from 'drizzle-orm';
import { AppError } from '../../shared/errors';
import { getCentralDatabase } from '../../shared/central-database';
import {
  centralAdCampaigns,
  centralAdCreatives,
  centralAdTemplates,
  centralCampaignDistributions,
  centralCampaignLifecycleEvents,
  centralConsentRecords,
} from '../../shared/central-database/schema';
import { recordCentralAuditLog } from './centralAuditService';

export const CAMPAIGN_STATUSES = [
  'DRAFT',
  'PENDING_REVIEW',
  'APPROVED',
  'SCHEDULED',
  'PUBLISHED',
  'PAUSED',
  'EXPIRED',
  'REJECTED',
  'ARCHIVED',
] as const;

export type CampaignStatus = (typeof CAMPAIGN_STATUSES)[number];

export const ALLOWED_ASSET_MIME_TYPES = ['image/png', 'image/jpeg', 'image/webp'] as const;
export const MAX_ASSET_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

const VALID_TRANSITIONS: Record<CampaignStatus, readonly CampaignStatus[]> = {
  DRAFT: ['PENDING_REVIEW', 'ARCHIVED'],
  PENDING_REVIEW: ['APPROVED', 'REJECTED'],
  REJECTED: ['DRAFT', 'PENDING_REVIEW', 'ARCHIVED'],
  APPROVED: ['SCHEDULED', 'PUBLISHED', 'ARCHIVED'],
  SCHEDULED: ['PUBLISHED', 'PAUSED', 'EXPIRED', 'ARCHIVED'],
  PUBLISHED: ['PAUSED', 'EXPIRED', 'ARCHIVED'],
  PAUSED: ['PUBLISHED', 'SCHEDULED', 'ARCHIVED'],
  EXPIRED: ['ARCHIVED'],
  ARCHIVED: [],
};

export interface CampaignActor {
  adminUserId: string;
  email: string;
  roleKey: string;
  requestId?: string | null;
  ipAddress?: string | null;
}

export interface AssetMetadataInput {
  fileName: string;
  storageKey: string;
  mimeType: string;
  sizeBytes: number;
  width?: number;
  height?: number;
  sha256?: string;
}

export interface CampaignTargetingInput {
  applications: Array<'DESKTOP' | 'OWNER_MOBILE' | 'MEMBER_MOBILE'>;
  platforms: Array<'WINDOWS' | 'MACOS' | 'LINUX' | 'ANDROID' | 'IOS'>;
  minAppVersion?: string | null;
  maxAppVersion?: string | null;
  releaseTrack?: string | null;
  gymIds?: string[];
  cohortTags?: string[];
}

export interface CreateCampaignInput {
  campaignKey: string;
  name: string;
  description?: string | null;
  objective?: string | null;
  campaignType?: string;
  headline: string;
  bodyCopy?: string | null;
  ctaLabel?: string | null;
  ctaTargetUrl?: string | null;
  mediaUrl?: string | null;
  assetMetadata?: AssetMetadataInput | null;
  priority?: number;
  startsAt?: string | null;
  endsAt?: string | null;
  timezone?: string;
  releaseTrack?: string | null;
  frequencyCap?: { maxImpressionsPerUser?: number; windowHours?: number } | null;
  targeting: CampaignTargetingInput;
  consentPurpose?: string;
}

export type UpdateCampaignInput = Partial<Omit<CreateCampaignInput, 'campaignKey'>>;

export interface ListCampaignsFilter {
  search?: string;
  status?: CampaignStatus;
  applicationKey?: 'DESKTOP' | 'OWNER_MOBILE' | 'MEMBER_MOBILE';
  platform?: 'WINDOWS' | 'MACOS' | 'LINUX' | 'ANDROID' | 'IOS';
  fromDate?: string;
  toDate?: string;
  sortBy?: 'createdAt' | 'updatedAt' | 'startsAt' | 'priority' | 'name';
  sortOrder?: 'asc' | 'desc';
  limit?: number;
  offset?: number;
}

export function validateSafeCtaUrl(url: string | null | undefined): string | null {
  if (!url) return null;
  const trimmed = url.trim();
  if (!trimmed) return null;

  // Reject any control chars, whitespace, or script/XSS patterns
  if (/[\x00-\x1f\x7f]/.test(trimmed) || /<script|javascript:|data:|vbscript:|file:/i.test(trimmed)) {
    throw AppError.validation('Unsafe CTA destination URL rejected', {
      ctaTargetUrl: ['URL must use https:// or a relative / path without unsafe schemes'],
    });
  }

  if (trimmed.startsWith('/')) {
    if (trimmed.startsWith('//')) {
      throw AppError.validation('Protocol-relative CTA URLs are not permitted', {
        ctaTargetUrl: ['Use https:// or a single-slash relative path'],
      });
    }
    return trimmed;
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    throw AppError.validation('Invalid CTA destination URL', {
      ctaTargetUrl: ['Must be a valid https:// URL or relative / path'],
    });
  }

  if (parsed.protocol !== 'https:') {
    throw AppError.validation('CTA destination URL must use HTTPS', {
      ctaTargetUrl: ['Only https:// URLs are permitted'],
    });
  }

  return parsed.toString();
}

export function validateAssetMetadata(
  asset: AssetMetadataInput | null | undefined
): Record<string, unknown> {
  if (!asset) return {};

  if (!ALLOWED_ASSET_MIME_TYPES.includes(asset.mimeType as (typeof ALLOWED_ASSET_MIME_TYPES)[number])) {
    throw AppError.validation('Unsupported creative asset MIME type', {
      mimeType: [`Allowed MIME types: ${ALLOWED_ASSET_MIME_TYPES.join(', ')}`],
    });
  }

  if (!Number.isFinite(asset.sizeBytes) || asset.sizeBytes <= 0 || asset.sizeBytes > MAX_ASSET_SIZE_BYTES) {
    throw AppError.validation('Creative asset exceeds size limit', {
      sizeBytes: [`File size must be between 1 byte and ${MAX_ASSET_SIZE_BYTES} bytes`],
    });
  }

  if (
    asset.storageKey.includes('..') ||
    !/^[a-zA-Z0-9/_-]+\.(png|jpe?g|webp)$/i.test(asset.storageKey)
  ) {
    throw AppError.validation('Invalid creative asset storage key', {
      storageKey: ['Storage key must be a safe alphanumeric path ending in .png, .jpg, .jpeg, or .webp'],
    });
  }

  if (asset.width !== undefined && (!Number.isInteger(asset.width) || asset.width <= 0 || asset.width > 4096)) {
    throw AppError.validation('Invalid creative image width', {
      width: ['Width must be a positive integer <= 4096'],
    });
  }

  if (asset.height !== undefined && (!Number.isInteger(asset.height) || asset.height <= 0 || asset.height > 4096)) {
    throw AppError.validation('Invalid creative image height', {
      height: ['Height must be a positive integer <= 4096'],
    });
  }

  return {
    fileName: asset.fileName.replace(/[^a-zA-Z0-9._-]/g, '_').slice(0, 120),
    storageKey: asset.storageKey,
    mimeType: asset.mimeType,
    sizeBytes: asset.sizeBytes,
    width: asset.width ?? null,
    height: asset.height ?? null,
    sha256: asset.sha256 ?? null,
  };
}

export function assertValidConsentPurpose(purpose: string | undefined): 'GYMDECK_PROMOTIONAL' {
  const resolved = purpose ?? 'GYMDECK_PROMOTIONAL';
  if (resolved !== 'GYMDECK_PROMOTIONAL') {
    throw AppError.validation('Invalid consent purpose for Advertisement Studio', {
      consentPurpose: [
        'GymDeck promotional campaigns must use GYMDECK_PROMOTIONAL consent purpose; operational or gym-local consent cannot be inferred.',
      ],
    });
  }
  return 'GYMDECK_PROMOTIONAL';
}

export async function getConsentEligibilitySummary(gymIds?: string[]) {
  const db = getCentralDatabase();
  const conditions = [eq(centralConsentRecords.purpose, 'GYMDECK_PROMOTIONAL')];
  if (gymIds && gymIds.length > 0) {
    conditions.push(inArray(centralConsentRecords.gymRegistryId, gymIds));
  }

  const rows = await db
    .select({
      status: centralConsentRecords.status,
      count: sql<number>`count(*)::int`,
    })
    .from(centralConsentRecords)
    .where(and(...conditions))
    .groupBy(centralConsentRecords.status);

  let grantedCount = 0;
  let deniedCount = 0;
  let withdrawnCount = 0;
  let unknownCount = 0;

  for (const row of rows) {
    if (row.status === 'GRANTED') grantedCount = row.count;
    else if (row.status === 'DENIED') deniedCount = row.count;
    else if (row.status === 'WITHDRAWN') withdrawnCount = row.count;
    else if (row.status === 'UNKNOWN') unknownCount = row.count;
  }

  const excludedCount = deniedCount + withdrawnCount + unknownCount;

  return {
    purpose: 'GYMDECK_PROMOTIONAL' as const,
    grantedCount,
    deniedCount,
    withdrawnCount,
    unknownCount,
    excludedCount,
    totalEvaluated: grantedCount + excludedCount,
    eligibleAudienceAvailable: grantedCount > 0,
  };
}

export async function getCentralCampaignsSummary() {
  const db = getCentralDatabase();
  const statusRows = await db
    .select({
      status: centralAdCampaigns.status,
      count: sql<number>`count(*)::int`,
    })
    .from(centralAdCampaigns)
    .groupBy(centralAdCampaigns.status);

  const counts: Record<string, number> = {
    DRAFT: 0,
    PENDING_REVIEW: 0,
    APPROVED: 0,
    SCHEDULED: 0,
    PUBLISHED: 0,
    PAUSED: 0,
    EXPIRED: 0,
    REJECTED: 0,
    ARCHIVED: 0,
  };

  let total = 0;
  for (const row of statusRows) {
    counts[row.status] = row.count;
    total += row.count;
  }

  const consentEligibility = await getConsentEligibilitySummary();

  return {
    totalCampaigns: total,
    byStatus: counts,
    consentEligibility,
  };
}

export async function listCentralCampaigns(filter: ListCampaignsFilter = {}) {
  const db = getCentralDatabase();
  const limit = Math.min(Math.max(filter.limit ?? 25, 1), 100);
  const offset = Math.max(filter.offset ?? 0, 0);

  const conditions = [];

  if (filter.search) {
    const q = `%${filter.search.trim()}%`;
    conditions.push(
      or(
        ilike(centralAdCampaigns.name, q),
        ilike(centralAdCampaigns.campaignKey, q),
        ilike(centralAdCampaigns.objective, q)
      )!
    );
  }

  if (filter.status) {
    conditions.push(eq(centralAdCampaigns.status, filter.status));
  }

  if (filter.fromDate) {
    conditions.push(gte(centralAdCampaigns.createdAt, new Date(filter.fromDate)));
  }

  if (filter.toDate) {
    conditions.push(lte(centralAdCampaigns.createdAt, new Date(filter.toDate)));
  }

  if (filter.applicationKey || filter.platform) {
    const distConditions = [];
    if (filter.applicationKey) {
      distConditions.push(eq(centralCampaignDistributions.applicationKey, filter.applicationKey));
    }
    if (filter.platform) {
      distConditions.push(
        sql`${centralCampaignDistributions.platforms} @> ${JSON.stringify([filter.platform])}::jsonb`
      );
    }
    const matchingDist = db
      .select({ campaignId: centralCampaignDistributions.campaignId })
      .from(centralCampaignDistributions)
      .where(and(...distConditions));
    conditions.push(inArray(centralAdCampaigns.id, matchingDist));
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  const sortCol =
    filter.sortBy === 'startsAt'
      ? centralAdCampaigns.startsAt
      : filter.sortBy === 'priority'
      ? centralAdCampaigns.priority
      : filter.sortBy === 'name'
      ? centralAdCampaigns.name
      : filter.sortBy === 'createdAt'
      ? centralAdCampaigns.createdAt
      : centralAdCampaigns.updatedAt;

  const orderExpr = filter.sortOrder === 'asc' ? asc(sortCol) : desc(sortCol);

  const [countRow] = await db
    .select({ total: sql<number>`count(*)::int` })
    .from(centralAdCampaigns)
    .where(whereClause);

  const rows = await db
    .select({
      id: centralAdCampaigns.id,
      campaignKey: centralAdCampaigns.campaignKey,
      name: centralAdCampaigns.name,
      description: centralAdCampaigns.description,
      objective: centralAdCampaigns.objective,
      campaignType: centralAdCampaigns.campaignType,
      status: centralAdCampaigns.status,
      priority: centralAdCampaigns.priority,
      startsAt: centralAdCampaigns.startsAt,
      endsAt: centralAdCampaigns.endsAt,
      timezone: centralAdCampaigns.timezone,
      releaseTrack: centralAdCampaigns.releaseTrack,
      consentPurpose: centralAdCampaigns.consentPurpose,
      targetingRules: centralAdCampaigns.targetingRules,
      createdAt: centralAdCampaigns.createdAt,
      updatedAt: centralAdCampaigns.updatedAt,
      headline: centralAdCreatives.headline,
      ctaLabel: centralAdCreatives.ctaLabel,
      ctaTargetUrl: centralAdCreatives.ctaTargetUrl,
    })
    .from(centralAdCampaigns)
    .innerJoin(centralAdCreatives, eq(centralAdCampaigns.creativeId, centralAdCreatives.id))
    .where(whereClause)
    .orderBy(orderExpr)
    .limit(limit)
    .offset(offset);

  return {
    items: rows,
    pagination: {
      total: countRow?.total ?? 0,
      limit,
      offset,
    },
  };
}

export async function getCentralCampaignById(campaignId: string) {
  const db = getCentralDatabase();

  const [row] = await db
    .select({
      campaign: centralAdCampaigns,
      creative: centralAdCreatives,
    })
    .from(centralAdCampaigns)
    .innerJoin(centralAdCreatives, eq(centralAdCampaigns.creativeId, centralAdCreatives.id))
    .where(eq(centralAdCampaigns.id, campaignId))
    .limit(1);

  if (!row) {
    throw AppError.notFound('Campaign not found');
  }

  const distributions = await db
    .select()
    .from(centralCampaignDistributions)
    .where(eq(centralCampaignDistributions.campaignId, campaignId));

  const lifecycleHistory = await db
    .select()
    .from(centralCampaignLifecycleEvents)
    .where(eq(centralCampaignLifecycleEvents.campaignId, campaignId))
    .orderBy(desc(centralCampaignLifecycleEvents.occurredAt));

  const gymIds = Array.isArray((row.campaign.targetingRules as Record<string, unknown>)?.gymIds)
    ? ((row.campaign.targetingRules as Record<string, unknown>).gymIds as string[])
    : undefined;
  const consentEligibility = await getConsentEligibilitySummary(gymIds);

  return {
    ...row.campaign,
    creative: row.creative,
    distributions,
    lifecycleHistory,
    consentEligibility,
  };
}

async function ensureDefaultAdTemplateId(): Promise<string> {
  const db = getCentralDatabase();
  const [existing] = await db
    .select({ id: centralAdTemplates.id })
    .from(centralAdTemplates)
    .where(eq(centralAdTemplates.templateKey, 'STUDIO_DEFAULT_BANNER'))
    .limit(1);
  if (existing) return existing.id;

  const [created] = await db
    .insert(centralAdTemplates)
    .values({
      templateKey: 'STUDIO_DEFAULT_BANNER',
      name: 'Advertisement Studio Standard Banner',
      layoutType: 'BANNER',
      schemaVersion: 1,
      slotSchema: { headline: 'string', bodyCopy: 'string', ctaLabel: 'string' },
      isActive: true,
    })
    .returning({ id: centralAdTemplates.id });

  return created!.id;
}

export async function createCentralCampaign(input: CreateCampaignInput, actor: CampaignActor) {
  const db = getCentralDatabase();
  const safeCtaUrl = validateSafeCtaUrl(input.ctaTargetUrl);
  const safeMediaUrl = validateSafeCtaUrl(input.mediaUrl);
  const safeAssetMeta = validateAssetMetadata(input.assetMetadata);
  const consentPurpose = assertValidConsentPurpose(input.consentPurpose);

  if (input.startsAt && input.endsAt && new Date(input.endsAt) <= new Date(input.startsAt)) {
    throw AppError.validation('Campaign end timestamp must be after start timestamp', {
      endsAt: ['endsAt must be later than startsAt'],
    });
  }

  const templateId = await ensureDefaultAdTemplateId();

  const [creative] = await db
    .insert(centralAdCreatives)
    .values({
      templateId,
      creativeName: `${input.name} — Primary Creative`,
      headline: input.headline.trim(),
      bodyCopy: input.bodyCopy?.trim() ?? null,
      ctaLabel: input.ctaLabel?.trim() ?? null,
      ctaTargetUrl: safeCtaUrl,
      mediaUrl: safeMediaUrl,
      status: 'DRAFT',
      createdByAdminId: actor.adminUserId,
    })
    .returning();

  const [campaign] = await db
    .insert(centralAdCampaigns)
    .values({
      campaignKey: input.campaignKey.trim(),
      name: input.name.trim(),
      description: input.description?.trim() ?? null,
      objective: input.objective?.trim() ?? null,
      campaignType: input.campaignType ?? 'PROMOTIONAL',
      creativeId: creative!.id,
      status: 'DRAFT',
      priority: input.priority ?? 100,
      startsAt: input.startsAt ? new Date(input.startsAt) : null,
      endsAt: input.endsAt ? new Date(input.endsAt) : null,
      timezone: input.timezone ?? 'UTC',
      releaseTrack: input.releaseTrack ?? null,
      frequencyCap: input.frequencyCap ?? {},
      consentPurpose,
      targetingRules: input.targeting as unknown as Record<string, unknown>,
      assetMetadata: safeAssetMeta,
      createdByAdminId: actor.adminUserId,
    })
    .returning();

  for (const appKey of input.targeting.applications) {
    await db.insert(centralCampaignDistributions).values({
      campaignId: campaign!.id,
      applicationKey: appKey,
      placementKey: 'STUDIO_DEFAULT',
      minAppVersion: input.targeting.minAppVersion ?? null,
      maxAppVersion: input.targeting.maxAppVersion ?? null,
      platforms: input.targeting.platforms,
      isEnabled: true,
    });
  }

  await db.insert(centralCampaignLifecycleEvents).values({
    campaignId: campaign!.id,
    fromStatus: null,
    toStatus: 'DRAFT',
    actorAdminId: actor.adminUserId,
    actorEmail: actor.email,
    actorRoleKey: actor.roleKey,
    note: 'Campaign created in DRAFT state',
  });

  await recordCentralAuditLog({
    actorAdminId: actor.adminUserId,
    actorEmail: actor.email,
    actorRoleKey: actor.roleKey,
    action: 'CENTRAL_CAMPAIGN_CREATED',
    resourceType: 'CENTRAL_AD_CAMPAIGN',
    resourceId: campaign!.id,
    outcome: 'SUCCESS',
    requestId: actor.requestId ?? null,
    ipAddress: actor.ipAddress ?? null,
    metadata: { campaignKey: campaign!.campaignKey, status: 'DRAFT' },
  });

  return getCentralCampaignById(campaign!.id);
}

export async function updateCentralCampaign(
  campaignId: string,
  input: UpdateCampaignInput,
  actor: CampaignActor
) {
  const db = getCentralDatabase();
  const existing = await getCentralCampaignById(campaignId);

  if (existing.status !== 'DRAFT' && existing.status !== 'REJECTED') {
    throw AppError.conflict(
      `Campaign in status ${existing.status} cannot be edited; only DRAFT or REJECTED campaigns can be updated`
    );
  }

  const safeCtaUrl =
    input.ctaTargetUrl !== undefined ? validateSafeCtaUrl(input.ctaTargetUrl) : undefined;
  const safeMediaUrl =
    input.mediaUrl !== undefined ? validateSafeCtaUrl(input.mediaUrl) : undefined;
  const safeAssetMeta =
    input.assetMetadata !== undefined ? validateAssetMetadata(input.assetMetadata) : undefined;
  if (input.consentPurpose !== undefined) {
    assertValidConsentPurpose(input.consentPurpose);
  }

  if (
    input.headline !== undefined ||
    input.bodyCopy !== undefined ||
    input.ctaLabel !== undefined ||
    safeCtaUrl !== undefined ||
    safeMediaUrl !== undefined
  ) {
    await db
      .update(centralAdCreatives)
      .set({
        ...(input.headline !== undefined ? { headline: input.headline.trim() } : {}),
        ...(input.bodyCopy !== undefined ? { bodyCopy: input.bodyCopy?.trim() ?? null } : {}),
        ...(input.ctaLabel !== undefined ? { ctaLabel: input.ctaLabel?.trim() ?? null } : {}),
        ...(safeCtaUrl !== undefined ? { ctaTargetUrl: safeCtaUrl } : {}),
        ...(safeMediaUrl !== undefined ? { mediaUrl: safeMediaUrl } : {}),
        updatedAt: new Date(),
      })
      .where(eq(centralAdCreatives.id, existing.creativeId));
  }

  await db
    .update(centralAdCampaigns)
    .set({
      ...(input.name !== undefined ? { name: input.name.trim() } : {}),
      ...(input.description !== undefined ? { description: input.description?.trim() ?? null } : {}),
      ...(input.objective !== undefined ? { objective: input.objective?.trim() ?? null } : {}),
      ...(input.campaignType !== undefined ? { campaignType: input.campaignType } : {}),
      ...(input.priority !== undefined ? { priority: input.priority } : {}),
      ...(input.startsAt !== undefined ? { startsAt: input.startsAt ? new Date(input.startsAt) : null } : {}),
      ...(input.endsAt !== undefined ? { endsAt: input.endsAt ? new Date(input.endsAt) : null } : {}),
      ...(input.timezone !== undefined ? { timezone: input.timezone } : {}),
      ...(input.releaseTrack !== undefined ? { releaseTrack: input.releaseTrack ?? null } : {}),
      ...(input.frequencyCap !== undefined ? { frequencyCap: input.frequencyCap ?? {} } : {}),
      ...(input.targeting !== undefined
        ? { targetingRules: input.targeting as unknown as Record<string, unknown> }
        : {}),
      ...(safeAssetMeta !== undefined ? { assetMetadata: safeAssetMeta } : {}),
      updatedAt: new Date(),
    })
    .where(eq(centralAdCampaigns.id, campaignId));

  if (input.targeting) {
    await db
      .delete(centralCampaignDistributions)
      .where(eq(centralCampaignDistributions.campaignId, campaignId));
    for (const appKey of input.targeting.applications) {
      await db.insert(centralCampaignDistributions).values({
        campaignId,
        applicationKey: appKey,
        placementKey: 'STUDIO_DEFAULT',
        minAppVersion: input.targeting.minAppVersion ?? null,
        maxAppVersion: input.targeting.maxAppVersion ?? null,
        platforms: input.targeting.platforms,
        isEnabled: true,
      });
    }
  }

  await recordCentralAuditLog({
    actorAdminId: actor.adminUserId,
    actorEmail: actor.email,
    actorRoleKey: actor.roleKey,
    action: 'CENTRAL_CAMPAIGN_UPDATED',
    resourceType: 'CENTRAL_AD_CAMPAIGN',
    resourceId: campaignId,
    outcome: 'SUCCESS',
    requestId: actor.requestId ?? null,
    ipAddress: actor.ipAddress ?? null,
    metadata: { updatedFields: Object.keys(input) },
  });

  return getCentralCampaignById(campaignId);
}

export async function transitionCentralCampaign(
  campaignId: string,
  targetStatus: CampaignStatus,
  actor: CampaignActor,
  options?: { note?: string; startsAt?: string; endsAt?: string; timezone?: string }
) {
  const db = getCentralDatabase();
  const existing = await getCentralCampaignById(campaignId);
  const currentStatus = existing.status as CampaignStatus;

  const allowed = VALID_TRANSITIONS[currentStatus] ?? [];
  if (!allowed.includes(targetStatus)) {
    throw AppError.conflict(
      `Invalid campaign lifecycle transition from ${currentStatus} to ${targetStatus}`
    );
  }

  const now = new Date();
  const updates: Record<string, unknown> = {
    status: targetStatus,
    updatedAt: now,
  };

  if (targetStatus === 'PENDING_REVIEW') {
    updates.submittedByAdminId = actor.adminUserId;
    updates.submittedAt = now;
  } else if (targetStatus === 'APPROVED') {
    updates.reviewedByAdminId = actor.adminUserId;
    updates.reviewedAt = now;
    updates.approvedByAdminId = actor.adminUserId;
    updates.approvedAt = now;
    updates.rejectionReason = null;
  } else if (targetStatus === 'REJECTED') {
    updates.reviewedByAdminId = actor.adminUserId;
    updates.reviewedAt = now;
    updates.rejectionReason = options?.note ?? 'Rejected during review';
  } else if (targetStatus === 'SCHEDULED') {
    if (options?.startsAt) updates.startsAt = new Date(options.startsAt);
    if (options?.endsAt) updates.endsAt = new Date(options.endsAt);
    if (options?.timezone) updates.timezone = options.timezone;
  } else if (targetStatus === 'PUBLISHED') {
    updates.publishedByAdminId = actor.adminUserId;
    updates.publishedAt = now;
  } else if (targetStatus === 'PAUSED') {
    updates.pausedByAdminId = actor.adminUserId;
    updates.pausedAt = now;
  } else if (targetStatus === 'ARCHIVED') {
    updates.archivedByAdminId = actor.adminUserId;
    updates.archivedAt = now;
  }

  await db
    .update(centralAdCampaigns)
    .set(updates)
    .where(eq(centralAdCampaigns.id, campaignId));

  await db.insert(centralCampaignLifecycleEvents).values({
    campaignId,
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
    action: `CENTRAL_CAMPAIGN_${targetStatus}`,
    resourceType: 'CENTRAL_AD_CAMPAIGN',
    resourceId: campaignId,
    outcome: 'SUCCESS',
    requestId: actor.requestId ?? null,
    ipAddress: actor.ipAddress ?? null,
    metadata: { fromStatus: currentStatus, toStatus: targetStatus },
  });

  return getCentralCampaignById(campaignId);
}
