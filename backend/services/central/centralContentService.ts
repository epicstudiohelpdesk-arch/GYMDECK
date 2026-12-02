/**
 * GymDeck Central — Phase D7: Content Management Service
 *
 * Manages centrally authored structured informational content, immutable
 * version snapshots, server-enforced lifecycle transitions, and audit logs.
 */

import { and, desc, eq, gte, ilike, lte, or, sql } from 'drizzle-orm';
import { AppError } from '../../shared/errors';
import { getCentralDatabase } from '../../shared/central-database';
import {
  centralContentItems,
  centralContentLifecycleEvents,
  centralContentVersions,
} from '../../shared/central-database/schema';
import { recordCentralAuditLog } from './centralAuditService';

export const CONTENT_CATEGORIES = [
  'ANNOUNCEMENT',
  'PRODUCT_UPDATE',
  'FEATURE_UPDATE',
  'MAINTENANCE_NOTICE',
  'SERVICE_NOTICE',
  'HELP_ARTICLE',
  'EDUCATIONAL_CONTENT',
  'NEWS',
] as const;

export type ContentCategory = (typeof CONTENT_CATEGORIES)[number];

export const CONTENT_STATUSES = [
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

export type ContentStatus = (typeof CONTENT_STATUSES)[number];

const VALID_CONTENT_TRANSITIONS: Record<ContentStatus, readonly ContentStatus[]> = {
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

export interface ContentActor {
  adminUserId: string;
  email: string;
  roleKey: string;
  requestId?: string | null;
  ipAddress?: string | null;
}

export interface ContentBlock {
  type: 'heading' | 'paragraph' | 'bullet_list' | 'callout' | 'link';
  text?: string;
  items?: string[];
  url?: string;
  tone?: 'info' | 'warning';
}

const UNSAFE_HTML_OR_SCRIPT = /<\s*script|<\s*iframe|javascript:|data:text\/html|on\w+\s*=/i;

export function assertSafeText(value: string, field: string) {
  if (UNSAFE_HTML_OR_SCRIPT.test(value)) {
    throw AppError.validation(`Unsafe HTML or script content rejected in ${field}`, {
      [field]: ['Executable scripts, iframes, and inline event handlers are not permitted'],
    });
  }
}

export function validateContentBlocks(blocks: ContentBlock[]): ContentBlock[] {
  if (!Array.isArray(blocks) || blocks.length === 0) {
    throw AppError.validation('Content body must contain at least one structured block', {
      bodyBlocks: ['At least one block is required'],
    });
  }
  for (const b of blocks) {
    if (b.text) assertSafeText(b.text, 'bodyBlocks.text');
    if (b.items) {
      for (const item of b.items) assertSafeText(item, 'bodyBlocks.items');
    }
    if (b.url) {
      assertSafeText(b.url, 'bodyBlocks.url');
      if (!b.url.startsWith('https://') && !b.url.startsWith('/')) {
        throw AppError.validation('Content link URL must use https:// or relative /', {
          url: ['Only https:// or relative / URLs are permitted'],
        });
      }
    }
  }
  return blocks;
}

export async function getCentralContentSummary() {
  const db = getCentralDatabase();
  const rows = await db
    .select({
      status: centralContentItems.status,
      count: sql<number>`count(*)::int`,
    })
    .from(centralContentItems)
    .groupBy(centralContentItems.status);

  const byStatus: Record<string, number> = {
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
  let totalItems = 0;
  for (const r of rows) {
    byStatus[r.status] = r.count;
    totalItems += r.count;
  }

  return { totalItems, byStatus };
}

export async function listCentralContent(filter: {
  search?: string;
  category?: ContentCategory;
  status?: ContentStatus;
  applicationKey?: string;
  platform?: string;
  locale?: string;
  fromDate?: string;
  toDate?: string;
  limit?: number;
  offset?: number;
} = {}) {
  const db = getCentralDatabase();
  const limit = Math.min(Math.max(filter.limit ?? 25, 1), 100);
  const offset = Math.max(filter.offset ?? 0, 0);

  const conditions = [];
  if (filter.category) conditions.push(eq(centralContentItems.category, filter.category));
  if (filter.status) conditions.push(eq(centralContentItems.status, filter.status));
  if (filter.locale) conditions.push(eq(centralContentItems.locale, filter.locale));
  if (filter.fromDate) conditions.push(gte(centralContentItems.createdAt, new Date(filter.fromDate)));
  if (filter.toDate) conditions.push(lte(centralContentItems.createdAt, new Date(filter.toDate)));
  if (filter.applicationKey) {
    conditions.push(
      sql`${centralContentItems.targetApplications} @> ${JSON.stringify([filter.applicationKey])}::jsonb`
    );
  }
  if (filter.platform) {
    conditions.push(
      sql`${centralContentItems.targetPlatforms} @> ${JSON.stringify([filter.platform])}::jsonb`
    );
  }
  if (filter.search) {
    const q = `%${filter.search.trim()}%`;
    conditions.push(
      or(
        ilike(centralContentItems.title, q),
        ilike(centralContentItems.contentKey, q),
        ilike(centralContentItems.summary, q)
      )!
    );
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  const [countRow] = await db
    .select({ total: sql<number>`count(*)::int` })
    .from(centralContentItems)
    .where(whereClause);

  const items = await db
    .select()
    .from(centralContentItems)
    .where(whereClause)
    .orderBy(desc(centralContentItems.updatedAt))
    .limit(limit)
    .offset(offset);

  return {
    items,
    pagination: { total: countRow?.total ?? 0, limit, offset },
  };
}

export async function getCentralContentById(contentId: string) {
  const db = getCentralDatabase();
  const [item] = await db
    .select()
    .from(centralContentItems)
    .where(eq(centralContentItems.id, contentId))
    .limit(1);

  if (!item) {
    throw AppError.notFound('Content item not found');
  }

  const versions = await db
    .select()
    .from(centralContentVersions)
    .where(eq(centralContentVersions.contentItemId, contentId))
    .orderBy(desc(centralContentVersions.versionNumber));

  const lifecycleHistory = await db
    .select()
    .from(centralContentLifecycleEvents)
    .where(eq(centralContentLifecycleEvents.contentItemId, contentId))
    .orderBy(desc(centralContentLifecycleEvents.occurredAt));

  return { ...item, versions, lifecycleHistory };
}

export async function createCentralContent(
  input: {
    contentKey: string;
    title: string;
    summary?: string | null;
    category: ContentCategory;
    locale?: string;
    bodyBlocks: ContentBlock[];
    targetApplications: string[];
    targetPlatforms: string[];
    minAppVersion?: string | null;
    maxAppVersion?: string | null;
    releaseTrack?: string | null;
    startsAt?: string | null;
    endsAt?: string | null;
  },
  actor: ContentActor
) {
  assertSafeText(input.title, 'title');
  if (input.summary) assertSafeText(input.summary, 'summary');
  const safeBlocks = validateContentBlocks(input.bodyBlocks);

  const db = getCentralDatabase();
  const [created] = await db
    .insert(centralContentItems)
    .values({
      contentKey: input.contentKey.trim(),
      title: input.title.trim(),
      summary: input.summary?.trim() ?? null,
      category: input.category,
      status: 'DRAFT',
      locale: input.locale ?? 'en-IN',
      currentVersion: 1,
      bodyBlocks: safeBlocks as unknown as Array<Record<string, unknown>>,
      targetApplications: input.targetApplications,
      targetPlatforms: input.targetPlatforms,
      minAppVersion: input.minAppVersion ?? null,
      maxAppVersion: input.maxAppVersion ?? null,
      releaseTrack: input.releaseTrack ?? null,
      startsAt: input.startsAt ? new Date(input.startsAt) : null,
      endsAt: input.endsAt ? new Date(input.endsAt) : null,
      createdByAdminId: actor.adminUserId,
    })
    .returning();

  await db.insert(centralContentVersions).values({
    contentItemId: created!.id,
    versionNumber: 1,
    title: created!.title,
    summary: created!.summary,
    bodyBlocks: created!.bodyBlocks,
    actorAdminId: actor.adminUserId,
    actorEmail: actor.email,
  });

  await db.insert(centralContentLifecycleEvents).values({
    contentItemId: created!.id,
    fromStatus: null,
    toStatus: 'DRAFT',
    actorAdminId: actor.adminUserId,
    actorEmail: actor.email,
    actorRoleKey: actor.roleKey,
    note: 'Content item created in DRAFT',
  });

  await recordCentralAuditLog({
    actorAdminId: actor.adminUserId,
    actorEmail: actor.email,
    actorRoleKey: actor.roleKey,
    action: 'CENTRAL_CONTENT_CREATED',
    resourceType: 'CENTRAL_CONTENT_ITEM',
    resourceId: created!.id,
    outcome: 'SUCCESS',
    requestId: actor.requestId ?? null,
    ipAddress: actor.ipAddress ?? null,
    metadata: { contentKey: created!.contentKey, version: 1 },
  });

  return getCentralContentById(created!.id);
}

export async function updateCentralContent(
  contentId: string,
  input: {
    title?: string;
    summary?: string | null;
    category?: ContentCategory;
    locale?: string;
    bodyBlocks?: ContentBlock[];
    targetApplications?: string[];
    targetPlatforms?: string[];
  },
  actor: ContentActor
) {
  const db = getCentralDatabase();
  const existing = await getCentralContentById(contentId);

  if (existing.status !== 'DRAFT' && existing.status !== 'REJECTED') {
    throw AppError.conflict(
      `Content in status ${existing.status} cannot be edited; only DRAFT or REJECTED content can be updated`
    );
  }

  if (input.title) assertSafeText(input.title, 'title');
  if (input.summary) assertSafeText(input.summary, 'summary');
  const safeBlocks = input.bodyBlocks ? validateContentBlocks(input.bodyBlocks) : undefined;

  const nextVersion = existing.currentVersion + 1;
  const nextTitle = input.title ? input.title.trim() : existing.title;
  const nextSummary = input.summary !== undefined ? input.summary?.trim() ?? null : existing.summary;
  const nextBlocks = (safeBlocks ?? existing.bodyBlocks) as Array<Record<string, unknown>>;

  await db
    .update(centralContentItems)
    .set({
      title: nextTitle,
      summary: nextSummary,
      ...(input.category ? { category: input.category } : {}),
      ...(input.locale ? { locale: input.locale } : {}),
      bodyBlocks: nextBlocks,
      ...(input.targetApplications ? { targetApplications: input.targetApplications } : {}),
      ...(input.targetPlatforms ? { targetPlatforms: input.targetPlatforms } : {}),
      currentVersion: nextVersion,
      updatedAt: new Date(),
    })
    .where(eq(centralContentItems.id, contentId));

  await db.insert(centralContentVersions).values({
    contentItemId: contentId,
    versionNumber: nextVersion,
    title: nextTitle,
    summary: nextSummary,
    bodyBlocks: nextBlocks,
    actorAdminId: actor.adminUserId,
    actorEmail: actor.email,
  });

  await recordCentralAuditLog({
    actorAdminId: actor.adminUserId,
    actorEmail: actor.email,
    actorRoleKey: actor.roleKey,
    action: 'CENTRAL_CONTENT_UPDATED',
    resourceType: 'CENTRAL_CONTENT_ITEM',
    resourceId: contentId,
    outcome: 'SUCCESS',
    requestId: actor.requestId ?? null,
    ipAddress: actor.ipAddress ?? null,
    metadata: { version: nextVersion },
  });

  return getCentralContentById(contentId);
}

export async function transitionCentralContent(
  contentId: string,
  targetStatus: ContentStatus,
  actor: ContentActor,
  options?: { note?: string; startsAt?: string; endsAt?: string }
) {
  const db = getCentralDatabase();
  const existing = await getCentralContentById(contentId);
  const currentStatus = existing.status as ContentStatus;

  const allowed = VALID_CONTENT_TRANSITIONS[currentStatus] ?? [];
  if (!allowed.includes(targetStatus)) {
    throw AppError.conflict(
      `Invalid content lifecycle transition from ${currentStatus} to ${targetStatus}`
    );
  }

  const now = new Date();
  const updates: Record<string, unknown> = { status: targetStatus, updatedAt: now };
  if (targetStatus === 'APPROVED') {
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
    .update(centralContentItems)
    .set(updates)
    .where(eq(centralContentItems.id, contentId));

  await db.insert(centralContentLifecycleEvents).values({
    contentItemId: contentId,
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
    action: `CENTRAL_CONTENT_${targetStatus}`,
    resourceType: 'CENTRAL_CONTENT_ITEM',
    resourceId: contentId,
    outcome: 'SUCCESS',
    requestId: actor.requestId ?? null,
    ipAddress: actor.ipAddress ?? null,
    metadata: { fromStatus: currentStatus, toStatus: targetStatus },
  });

  return getCentralContentById(contentId);
}
