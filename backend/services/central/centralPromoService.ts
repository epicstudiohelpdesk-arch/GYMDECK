/**
 * GymDeck Central — Remote Promotional Manifest & Delivery Events Service (`/v1/central/promotions/v1`)
 *
 * Independent of Microsoft Store and Google Play build approvals.
 * Generates HMAC-SHA256 signed JSON manifests for placements that already exist
 * inside client apps, omitting empty placements when no active campaign matches.
 */

import * as crypto from 'crypto';
import { eq, and, inArray } from 'drizzle-orm';
import { AppError } from '../../shared/errors';
import { getCentralConfig } from '../../shared/central-config';
import { CentralDatabase, getCentralDatabase, centralSchema } from '../../shared/central-database';
import { constantTimeCompare } from '../../shared/security/crypto';

export interface SignedPromoPlacementItem {
  placementKey: string;
  campaignId: string;
  campaignKey: string;
  layoutType: string;
  templateKey: string;
  schemaVersion: number;
  priority: number;
  creative: {
    id: string;
    headline: string;
    bodyCopy: string | null;
    ctaLabel: string | null;
    ctaTargetUrl: string | null;
    mediaUrl: string | null;
    themeTokens: Record<string, unknown>;
  };
}

export interface SignedPromoManifestPayload {
  protocolVersion: 'v1';
  applicationKey: 'DESKTOP' | 'OWNER_MOBILE' | 'MEMBER_MOBILE';
  platform: 'WINDOWS' | 'MACOS' | 'LINUX' | 'ANDROID' | 'IOS';
  appVersion: string;
  issuedAt: string;
  validUntil: string;
  manifestVersion: string;
  placements: SignedPromoPlacementItem[];
}

export interface SignedPromoManifestResponse extends SignedPromoManifestPayload {
  signature: string;
}

/**
 * Simple semantic version comparison helper (`a` vs `b`: -1 | 0 | 1).
 */
export function compareSemver(a: string, b: string): number {
  const parse = (v: string) =>
    v
      .replace(/^v/i, '')
      .split('-')[0]!
      .split('.')
      .map((n) => parseInt(n, 10) || 0);

  const pa = parse(a);
  const pb = parse(b);
  const len = Math.max(pa.length, pb.length, 3);
  for (let i = 0; i < len; i += 1) {
    const va = pa[i] ?? 0;
    const vb = pb[i] ?? 0;
    if (va < vb) return -1;
    if (va > vb) return 1;
  }
  return 0;
}

export function signPromoManifestPayload(
  payload: SignedPromoManifestPayload,
  signingSecret: string
): string {
  const canonical = JSON.stringify(payload);
  return crypto.createHmac('sha256', signingSecret).update(canonical).digest('hex');
}

export function verifyPromoManifestSignature(
  manifest: SignedPromoManifestResponse,
  signingSecret: string
): boolean {
  const { signature, ...payload } = manifest;
  const expected = signPromoManifestPayload(payload, signingSecret);
  return constantTimeCompare(signature, expected);
}

export async function getSignedPromoManifest(
  query: {
    applicationKey: 'DESKTOP' | 'OWNER_MOBILE' | 'MEMBER_MOBILE';
    platform: 'WINDOWS' | 'MACOS' | 'LINUX' | 'ANDROID' | 'IOS';
    appVersion: string;
    externalGymId?: string;
  },
  db: CentralDatabase = getCentralDatabase()
): Promise<SignedPromoManifestResponse> {
  const cfg = getCentralConfig();
  const now = new Date();
  const validUntil = new Date(now.getTime() + cfg.promoManifestTtlSeconds * 1000);

  const placements = await db
    .select()
    .from(centralSchema.centralPromotionalPlacements)
    .where(
      and(
        eq(centralSchema.centralPromotionalPlacements.applicationKey, query.applicationKey),
        eq(centralSchema.centralPromotionalPlacements.isEnabled, true)
      )
    );

  const enabledPlacementKeys = new Set(placements.map((p) => p.placementKey));

  const candidateRows = await db
    .select({
      distribution: centralSchema.centralCampaignDistributions,
      campaign: centralSchema.centralAdCampaigns,
      creative: centralSchema.centralAdCreatives,
      template: centralSchema.centralAdTemplates,
    })
    .from(centralSchema.centralCampaignDistributions)
    .innerJoin(
      centralSchema.centralAdCampaigns,
      eq(centralSchema.centralCampaignDistributions.campaignId, centralSchema.centralAdCampaigns.id)
    )
    .innerJoin(
      centralSchema.centralAdCreatives,
      eq(centralSchema.centralAdCampaigns.creativeId, centralSchema.centralAdCreatives.id)
    )
    .innerJoin(
      centralSchema.centralAdTemplates,
      eq(centralSchema.centralAdCreatives.templateId, centralSchema.centralAdTemplates.id)
    )
    .where(
      and(
        eq(centralSchema.centralCampaignDistributions.applicationKey, query.applicationKey),
        eq(centralSchema.centralCampaignDistributions.isEnabled, true),
        eq(centralSchema.centralAdCampaigns.status, 'ACTIVE'),
        eq(centralSchema.centralAdCreatives.status, 'APPROVED'),
        eq(centralSchema.centralAdTemplates.isActive, true)
      )
    );

  // Pick the highest-priority active campaign for each placement; omit empty slots.
  const bestByPlacement = new Map<string, SignedPromoPlacementItem>();

  for (const row of candidateRows) {
    const { distribution, campaign, creative, template } = row;
    if (!enabledPlacementKeys.has(distribution.placementKey)) continue;

    if (campaign.startsAt && campaign.startsAt.getTime() > now.getTime()) continue;
    if (campaign.endsAt && campaign.endsAt.getTime() <= now.getTime()) continue;

    if (distribution.platforms.length > 0 && !distribution.platforms.includes(query.platform)) {
      continue;
    }
    if (distribution.minAppVersion && compareSemver(query.appVersion, distribution.minAppVersion) < 0) {
      continue;
    }
    if (distribution.maxAppVersion && compareSemver(query.appVersion, distribution.maxAppVersion) > 0) {
      continue;
    }

    const targetGymIds = Array.isArray(campaign.targetingRules?.gymIds)
      ? (campaign.targetingRules.gymIds as unknown[]).map(String)
      : null;
    if (targetGymIds && targetGymIds.length > 0) {
      if (!query.externalGymId || !targetGymIds.includes(query.externalGymId)) {
        continue;
      }
    }

    const existingBest = bestByPlacement.get(distribution.placementKey);
    if (existingBest && existingBest.priority >= campaign.priority) {
      continue;
    }

    bestByPlacement.set(distribution.placementKey, {
      placementKey: distribution.placementKey,
      campaignId: campaign.id,
      campaignKey: campaign.campaignKey,
      layoutType: template.layoutType,
      templateKey: template.templateKey,
      schemaVersion: template.schemaVersion,
      priority: campaign.priority,
      creative: {
        id: creative.id,
        headline: creative.headline,
        bodyCopy: creative.bodyCopy,
        ctaLabel: creative.ctaLabel,
        ctaTargetUrl: creative.ctaTargetUrl,
        mediaUrl: creative.mediaUrl,
        themeTokens: creative.themeTokens,
      },
    });
  }

  const activePlacements = Array.from(bestByPlacement.values()).sort((a, b) =>
    a.placementKey.localeCompare(b.placementKey)
  );

  const manifestVersion = crypto
    .createHash('sha256')
    .update(JSON.stringify(activePlacements))
    .digest('hex')
    .slice(0, 16);

  const payload: SignedPromoManifestPayload = {
    protocolVersion: 'v1',
    applicationKey: query.applicationKey,
    platform: query.platform,
    appVersion: query.appVersion,
    issuedAt: now.toISOString(),
    validUntil: validUntil.toISOString(),
    manifestVersion,
    placements: activePlacements,
  };

  return {
    ...payload,
    signature: signPromoManifestPayload(payload, cfg.promoSigningSecret),
  };
}

export interface PromoDeliveryEventInput {
  eventId: string;
  campaignId: string;
  applicationKey: 'DESKTOP' | 'OWNER_MOBILE' | 'MEMBER_MOBILE';
  placementKey: string;
  installationId?: string;
  platform: 'WINDOWS' | 'MACOS' | 'LINUX' | 'ANDROID' | 'IOS';
  appVersion: string;
  eventType:
    | 'PUBLISHED'
    | 'CONFIG_DELIVERED'
    | 'AD_RENDERED'
    | 'AD_VIEWED'
    | 'AD_CLICKED'
    | 'CTA_CONVERTED'
    | 'DELIVERY_FAILED';
  occurredAt: string;
  metadata?: Record<string, unknown>;
}

export async function recordPromoDeliveryEvents(
  events: PromoDeliveryEventInput[],
  db: CentralDatabase = getCentralDatabase()
): Promise<{ acceptedCount: number; deduplicatedCount: number }> {
  const uniqueCampaignIds = Array.from(new Set(events.map((e) => e.campaignId)));
  if (uniqueCampaignIds.length > 0) {
    const existingCampaigns = await db
      .select({ id: centralSchema.centralAdCampaigns.id })
      .from(centralSchema.centralAdCampaigns)
      .where(inArray(centralSchema.centralAdCampaigns.id, uniqueCampaignIds));

    const foundSet = new Set(existingCampaigns.map((c) => c.id));
    const missingCampaignId = uniqueCampaignIds.find((id) => !foundSet.has(id));
    if (missingCampaignId) {
      throw AppError.notFound(`Promotional campaign not found: ${missingCampaignId}`);
    }
  }

  let acceptedCount = 0;
  let deduplicatedCount = 0;

  for (const event of events) {
    const inserted = await db
      .insert(centralSchema.centralCampaignDeliveryEvents)
      .values({
        eventId: event.eventId,
        campaignId: event.campaignId,
        applicationKey: event.applicationKey,
        placementKey: event.placementKey,
        installationId: event.installationId ?? null,
        platform: event.platform,
        appVersion: event.appVersion,
        eventType: event.eventType,
        metadata: event.metadata ?? {},
        occurredAt: new Date(event.occurredAt),
      })
      .onConflictDoNothing({
        target: centralSchema.centralCampaignDeliveryEvents.eventId,
      })
      .returning({ id: centralSchema.centralCampaignDeliveryEvents.id });

    if (inserted.length > 0) {
      acceptedCount += 1;
    } else {
      deduplicatedCount += 1;
    }
  }

  return { acceptedCount, deduplicatedCount };
}
