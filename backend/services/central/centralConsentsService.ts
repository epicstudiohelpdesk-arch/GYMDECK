/**
 * GymDeck Central — Consent & Privacy Intelligence Service (Read-Only)
 *
 * Provides purpose-scoped consent analytics, privacy dashboard metrics,
 * pseudonymous consent registry, and immutable historical event inspection.
 *
 * Strict privacy guarantees:
 * - Four independent purposes (never inferred from one another).
 * - `UNKNOWN` is never treated as `GRANTED`.
 * - No member phone numbers, emails, contact hashes, passwords, tokens,
 *   device fingerprints, payment credentials, or identity documents are exposed.
 * - Read-only: does not mutate or override member/gym consent state.
 */

import { and, asc, desc, eq, gte, ilike, isNull, lte, or, sql } from 'drizzle-orm';
import { AppError } from '../../shared/errors';
import { CentralDatabase, getCentralDatabase, centralSchema } from '../../shared/central-database';
import type {
  CentralConsentPurpose,
  CentralConsentStatus,
} from '../../shared/central-database/schema/consents';

export interface ConsentPurposeMeta {
  purpose: CentralConsentPurpose;
  label: string;
  description: string;
  legalReviewNote: string;
}

export const CONSENT_PURPOSE_METADATA: readonly ConsentPurposeMeta[] = [
  {
    purpose: 'GYM_OPERATIONAL',
    label: 'Gym Operational',
    description: 'Attendance, membership administration, and core gym services.',
    legalReviewNote:
      'Flagged for legal review: confirm contractual necessity vs consent basis and gym data-controller boundary.',
  },
  {
    purpose: 'GYM_PROMOTIONAL',
    label: 'Gym Promotional',
    description: 'Promotional communication initiated by the gym.',
    legalReviewNote:
      'Flagged for legal review: requires explicit opt-in wording, gym controller attribution, and opt-out retention rules.',
  },
  {
    purpose: 'GYMDECK_PROMOTIONAL',
    label: 'GymDeck Promotional',
    description: 'Promotional communication initiated by GymDeck.',
    legalReviewNote:
      'Flagged for legal review: GymDeck acts as direct controller; verify standalone opt-in and cross-tenant marketing restrictions.',
  },
  {
    purpose: 'MEMBER_APP_NOTIFICATIONS',
    label: 'Member App Notifications',
    description: 'Notifications delivered through the GymDeck Member App.',
    legalReviewNote:
      'Flagged for legal review: distinguish transactional service alerts from promotional push notifications.',
  },
] as const;

export interface LegalReviewFlag {
  area: string;
  status: 'REQUIRES_LEGAL_REVIEW';
  detail: string;
}

export const CONSENT_LEGAL_REVIEW_FLAGS: readonly LegalReviewFlag[] = [
  {
    area: 'Legal Basis & Controller / Processor Roles',
    status: 'REQUIRES_LEGAL_REVIEW',
    detail:
      'Clarify where the gym acts as Data Controller and GymDeck acts as Data Processor (GYM_OPERATIONAL, GYM_PROMOTIONAL) versus GymDeck acting as independent Controller (GYMDECK_PROMOTIONAL, MEMBER_APP_NOTIFICATIONS).',
  },
  {
    area: 'Consent Wording & Granularity',
    status: 'REQUIRES_LEGAL_REVIEW',
    detail:
      'Verify standalone notice and affirmative opt-in wording for each of the four independent purposes across Desktop ERP, Owner Mobile, and Member App.',
  },
  {
    area: 'Retention & Withdrawal SLA',
    status: 'REQUIRES_LEGAL_REVIEW',
    detail:
      'Confirm retention window for immutable consent event logs after withdrawal or account deletion.',
  },
];

export interface CentralConsentsSummaryResponse {
  readOnly: true;
  totals: {
    totalRecords: number;
    granted: number;
    denied: number;
    withdrawn: number;
    unknown: number;
  };
  byPurpose: Array<{
    purpose: CentralConsentPurpose;
    label: string;
    description: string;
    legalReviewNote: string;
    total: number;
    granted: number;
    denied: number;
    withdrawn: number;
    unknown: number;
  }>;
  bySource: Array<{
    collectionSource: string;
    count: number;
  }>;
  attentionCounts: {
    unknownCount: number;
    withdrawnCount: number;
    missingPolicyVersionCount: number;
    pendingDeletionCount: number;
  };
  recentChangesSummary: Array<{
    purpose: CentralConsentPurpose;
    newStatus: CentralConsentStatus;
    count: number;
  }>;
  legalReviewFlags: readonly LegalReviewFlag[];
}

export interface ListCentralConsentsQuery {
  search?: string;
  purpose?: CentralConsentPurpose;
  status?: CentralConsentStatus;
  collectionSource?: string;
  gymId?: string;
  fromDate?: string;
  toDate?: string;
  requiresAttention?: boolean;
  sortBy?: 'recordedAt' | 'updatedAt' | 'withdrawnAt' | 'purpose' | 'status';
  sortOrder?: 'asc' | 'desc';
  limit?: number;
  offset?: number;
}

export interface CentralConsentRecordItem {
  id: string;
  subjectType: string;
  purpose: CentralConsentPurpose;
  status: CentralConsentStatus;
  collectionSource: string;
  policyVersion: string | null;
  recordingActor: string;
  evidenceRef: string | null;
  legalBasisNote: string | null;
  recordedAt: string;
  updatedAt: string;
  withdrawnAt: string | null;
  historyEventCount: number;
  memberRef: {
    id: string;
    externalMemberId: string;
    membershipStatus: string;
    memberAppEnrolled: boolean;
    deletionRequestedAt: string | null;
    anonymizedAt: string | null;
  } | null;
  gym: {
    id: string;
    gymName: string;
    externalGymId: string;
    city: string | null;
    country: string | null;
  } | null;
  owner: {
    id: string;
    fullName: string;
    accountStatus: string;
  } | null;
}

export interface CentralConsentEventItem {
  id: string;
  consentRecordId: string;
  purpose: CentralConsentPurpose;
  previousStatus: CentralConsentStatus | null;
  newStatus: CentralConsentStatus;
  collectionSource: string;
  policyVersion: string | null;
  recordingActor: string;
  evidenceRef: string | null;
  changeReason: string | null;
  occurredAt: string;
}

export interface ListCentralConsentsResponse {
  items: CentralConsentRecordItem[];
  total: number;
  limit: number;
  offset: number;
  recentEvents: Array<{
    id: string;
    consentRecordId: string;
    purpose: CentralConsentPurpose;
    previousStatus: CentralConsentStatus | null;
    newStatus: CentralConsentStatus;
    collectionSource: string;
    policyVersion: string | null;
    occurredAt: string;
    externalMemberId: string | null;
    gymName: string | null;
  }>;
}

export interface CentralConsentDetailResponse {
  record: CentralConsentRecordItem;
  events: CentralConsentEventItem[];
  historyIncluded: boolean;
  legalReviewFlags: readonly LegalReviewFlag[];
}

export async function getCentralConsentsSummary(
  db: CentralDatabase = getCentralDatabase()
): Promise<CentralConsentsSummaryResponse> {
  const [purposeStatusRows, sourceRows, attentionRow, deletionRow, recentAggRows] = await Promise.all([
    db
      .select({
        purpose: centralSchema.centralConsentRecords.purpose,
        status: centralSchema.centralConsentRecords.status,
        count: sql<number>`count(*)::int`,
      })
      .from(centralSchema.centralConsentRecords)
      .groupBy(centralSchema.centralConsentRecords.purpose, centralSchema.centralConsentRecords.status),
    db
      .select({
        collectionSource: centralSchema.centralConsentRecords.collectionSource,
        count: sql<number>`count(*)::int`,
      })
      .from(centralSchema.centralConsentRecords)
      .groupBy(centralSchema.centralConsentRecords.collectionSource)
      .orderBy(desc(sql`count(*)`), asc(centralSchema.centralConsentRecords.collectionSource)),
    db
      .select({
        unknownCount: sql<number>`count(*) filter (where ${centralSchema.centralConsentRecords.status} = 'UNKNOWN')::int`,
        withdrawnCount: sql<number>`count(*) filter (where ${centralSchema.centralConsentRecords.status} = 'WITHDRAWN')::int`,
        missingPolicyVersionCount: sql<number>`count(*) filter (where ${centralSchema.centralConsentRecords.policyVersion} is null or ${centralSchema.centralConsentRecords.policyVersion} = '')::int`,
      })
      .from(centralSchema.centralConsentRecords),
    db
      .select({
        pendingDeletionCount: sql<number>`count(*)::int`,
      })
      .from(centralSchema.centralMemberDirectory)
      .where(
        and(
          sql`${centralSchema.centralMemberDirectory.deletionRequestedAt} is not null`,
          isNull(centralSchema.centralMemberDirectory.anonymizedAt)
        )
      ),
    db
      .select({
        purpose: centralSchema.centralConsentEvents.purpose,
        newStatus: centralSchema.centralConsentEvents.newStatus,
        count: sql<number>`count(*)::int`,
      })
      .from(centralSchema.centralConsentEvents)
      .where(sql`${centralSchema.centralConsentEvents.occurredAt} >= NOW() - INTERVAL '30 days'`)
      .groupBy(centralSchema.centralConsentEvents.purpose, centralSchema.centralConsentEvents.newStatus)
      .orderBy(desc(sql`count(*)`)),
  ]);

  const byPurposeMap = new Map<
    CentralConsentPurpose,
    { granted: number; denied: number; withdrawn: number; unknown: number; total: number }
  >();
  for (const meta of CONSENT_PURPOSE_METADATA) {
    byPurposeMap.set(meta.purpose, {
      granted: 0,
      denied: 0,
      withdrawn: 0,
      unknown: 0,
      total: 0,
    });
  }

  let totalRecords = 0;
  let granted = 0;
  let denied = 0;
  let withdrawn = 0;
  let unknown = 0;

  for (const row of purposeStatusRows) {
    const bucket = byPurposeMap.get(row.purpose as CentralConsentPurpose);
    if (!bucket) continue;
    const count = Number(row.count ?? 0);
    totalRecords += count;
    bucket.total += count;
    if (row.status === 'GRANTED') {
      granted += count;
      bucket.granted += count;
    } else if (row.status === 'DENIED') {
      denied += count;
      bucket.denied += count;
    } else if (row.status === 'WITHDRAWN') {
      withdrawn += count;
      bucket.withdrawn += count;
    } else {
      unknown += count;
      bucket.unknown += count;
    }
  }

  const byPurpose = CONSENT_PURPOSE_METADATA.map((meta) => {
    const counts = byPurposeMap.get(meta.purpose)!;
    return {
      purpose: meta.purpose,
      label: meta.label,
      description: meta.description,
      legalReviewNote: meta.legalReviewNote,
      total: counts.total,
      granted: counts.granted,
      denied: counts.denied,
      withdrawn: counts.withdrawn,
      unknown: counts.unknown,
    };
  });

  return {
    readOnly: true,
    totals: {
      totalRecords,
      granted,
      denied,
      withdrawn,
      unknown,
    },
    byPurpose,
    bySource: sourceRows.map((row) => ({
      collectionSource: row.collectionSource,
      count: Number(row.count ?? 0),
    })),
    attentionCounts: {
      unknownCount: Number(attentionRow[0]?.unknownCount ?? 0),
      withdrawnCount: Number(attentionRow[0]?.withdrawnCount ?? 0),
      missingPolicyVersionCount: Number(attentionRow[0]?.missingPolicyVersionCount ?? 0),
      pendingDeletionCount: Number(deletionRow[0]?.pendingDeletionCount ?? 0),
    },
    recentChangesSummary: recentAggRows.map((row) => ({
      purpose: row.purpose as CentralConsentPurpose,
      newStatus: row.newStatus as CentralConsentStatus,
      count: Number(row.count ?? 0),
    })),
    legalReviewFlags: CONSENT_LEGAL_REVIEW_FLAGS,
  };
}

export async function listCentralConsents(
  query: ListCentralConsentsQuery = {},
  db: CentralDatabase = getCentralDatabase()
): Promise<ListCentralConsentsResponse> {
  const limit = Math.min(Math.max(query.limit ?? 25, 1), 100);
  const offset = Math.max(query.offset ?? 0, 0);

  const conditions = [];

  if (query.purpose) {
    conditions.push(eq(centralSchema.centralConsentRecords.purpose, query.purpose));
  }
  if (query.status) {
    conditions.push(eq(centralSchema.centralConsentRecords.status, query.status));
  }
  if (query.collectionSource?.trim()) {
    conditions.push(
      eq(centralSchema.centralConsentRecords.collectionSource, query.collectionSource.trim())
    );
  }
  if (query.gymId) {
    conditions.push(eq(centralSchema.centralConsentRecords.gymRegistryId, query.gymId));
  }
  if (query.fromDate) {
    const parsedFrom = new Date(query.fromDate);
    if (!Number.isNaN(parsedFrom.getTime())) {
      conditions.push(gte(centralSchema.centralConsentRecords.recordedAt, parsedFrom));
    }
  }
  if (query.toDate) {
    const parsedTo = new Date(query.toDate);
    if (!Number.isNaN(parsedTo.getTime())) {
      conditions.push(lte(centralSchema.centralConsentRecords.recordedAt, parsedTo));
    }
  }
  if (query.requiresAttention) {
    conditions.push(
      or(
        eq(centralSchema.centralConsentRecords.status, 'UNKNOWN'),
        eq(centralSchema.centralConsentRecords.status, 'WITHDRAWN'),
        isNull(centralSchema.centralConsentRecords.policyVersion),
        eq(centralSchema.centralConsentRecords.policyVersion, '')
      )!
    );
  }
  if (query.search?.trim()) {
    const term = `%${query.search.trim()}%`;
    conditions.push(
      or(
        ilike(centralSchema.centralMemberDirectory.externalMemberId, term),
        ilike(centralSchema.centralGymRegistry.gymName, term),
        ilike(centralSchema.centralGymRegistry.externalGymId, term),
        ilike(centralSchema.centralConsentRecords.policyVersion, term),
        ilike(centralSchema.centralConsentRecords.collectionSource, term),
        ilike(centralSchema.centralConsentRecords.evidenceRef, term)
      )!
    );
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  const sortDirection = query.sortOrder === 'asc' ? asc : desc;
  const orderExpr = (() => {
    switch (query.sortBy) {
      case 'updatedAt':
        return sortDirection(centralSchema.centralConsentRecords.updatedAt);
      case 'withdrawnAt':
        return sortDirection(centralSchema.centralConsentRecords.withdrawnAt);
      case 'purpose':
        return sortDirection(centralSchema.centralConsentRecords.purpose);
      case 'status':
        return sortDirection(centralSchema.centralConsentRecords.status);
      case 'recordedAt':
      default:
        return sortDirection(centralSchema.centralConsentRecords.recordedAt);
    }
  })();

  const eventCountSq = db
    .select({
      consentRecordId: centralSchema.centralConsentEvents.consentRecordId,
      eventCount: sql<number>`count(*)::int`.as('event_count'),
    })
    .from(centralSchema.centralConsentEvents)
    .groupBy(centralSchema.centralConsentEvents.consentRecordId)
    .as('event_counts');

  const [countRows, rows, recentEventRows] = await Promise.all([
    db
      .select({ total: sql<number>`count(*)::int` })
      .from(centralSchema.centralConsentRecords)
      .leftJoin(
        centralSchema.centralMemberDirectory,
        eq(
          centralSchema.centralConsentRecords.memberDirectoryId,
          centralSchema.centralMemberDirectory.id
        )
      )
      .leftJoin(
        centralSchema.centralGymRegistry,
        eq(centralSchema.centralConsentRecords.gymRegistryId, centralSchema.centralGymRegistry.id)
      )
      .where(whereClause),
    db
      .select({
        id: centralSchema.centralConsentRecords.id,
        subjectType: centralSchema.centralConsentRecords.subjectType,
        purpose: centralSchema.centralConsentRecords.purpose,
        status: centralSchema.centralConsentRecords.status,
        collectionSource: centralSchema.centralConsentRecords.collectionSource,
        policyVersion: centralSchema.centralConsentRecords.policyVersion,
        recordingActor: centralSchema.centralConsentRecords.recordingActor,
        evidenceRef: centralSchema.centralConsentRecords.evidenceRef,
        legalBasisNote: centralSchema.centralConsentRecords.legalBasisNote,
        recordedAt: centralSchema.centralConsentRecords.recordedAt,
        updatedAt: centralSchema.centralConsentRecords.updatedAt,
        withdrawnAt: centralSchema.centralConsentRecords.withdrawnAt,
        historyEventCount: sql<number>`coalesce(${eventCountSq.eventCount}, 0)::int`,
        memberId: centralSchema.centralMemberDirectory.id,
        externalMemberId: centralSchema.centralMemberDirectory.externalMemberId,
        membershipStatus: centralSchema.centralMemberDirectory.membershipStatus,
        memberAppEnrolled: centralSchema.centralMemberDirectory.memberAppEnrolled,
        deletionRequestedAt: centralSchema.centralMemberDirectory.deletionRequestedAt,
        anonymizedAt: centralSchema.centralMemberDirectory.anonymizedAt,
        gymId: centralSchema.centralGymRegistry.id,
        gymName: centralSchema.centralGymRegistry.gymName,
        externalGymId: centralSchema.centralGymRegistry.externalGymId,
        gymCity: centralSchema.centralGymRegistry.city,
        gymCountry: centralSchema.centralGymRegistry.country,
        ownerId: centralSchema.centralOwnerAccounts.id,
        ownerFullName: centralSchema.centralOwnerAccounts.fullName,
        ownerAccountStatus: centralSchema.centralOwnerAccounts.accountStatus,
      })
      .from(centralSchema.centralConsentRecords)
      .leftJoin(
        centralSchema.centralMemberDirectory,
        eq(
          centralSchema.centralConsentRecords.memberDirectoryId,
          centralSchema.centralMemberDirectory.id
        )
      )
      .leftJoin(
        centralSchema.centralGymRegistry,
        eq(centralSchema.centralConsentRecords.gymRegistryId, centralSchema.centralGymRegistry.id)
      )
      .leftJoin(
        centralSchema.centralOwnerAccounts,
        eq(
          centralSchema.centralConsentRecords.ownerAccountId,
          centralSchema.centralOwnerAccounts.id
        )
      )
      .leftJoin(
        eventCountSq,
        eq(centralSchema.centralConsentRecords.id, eventCountSq.consentRecordId)
      )
      .where(whereClause)
      .orderBy(orderExpr, desc(centralSchema.centralConsentRecords.id))
      .limit(limit)
      .offset(offset),
    db
      .select({
        id: centralSchema.centralConsentEvents.id,
        consentRecordId: centralSchema.centralConsentEvents.consentRecordId,
        purpose: centralSchema.centralConsentEvents.purpose,
        previousStatus: centralSchema.centralConsentEvents.previousStatus,
        newStatus: centralSchema.centralConsentEvents.newStatus,
        collectionSource: centralSchema.centralConsentEvents.collectionSource,
        policyVersion: centralSchema.centralConsentEvents.policyVersion,
        occurredAt: centralSchema.centralConsentEvents.occurredAt,
        externalMemberId: centralSchema.centralMemberDirectory.externalMemberId,
        gymName: centralSchema.centralGymRegistry.gymName,
      })
      .from(centralSchema.centralConsentEvents)
      .innerJoin(
        centralSchema.centralConsentRecords,
        eq(
          centralSchema.centralConsentEvents.consentRecordId,
          centralSchema.centralConsentRecords.id
        )
      )
      .leftJoin(
        centralSchema.centralMemberDirectory,
        eq(
          centralSchema.centralConsentRecords.memberDirectoryId,
          centralSchema.centralMemberDirectory.id
        )
      )
      .leftJoin(
        centralSchema.centralGymRegistry,
        eq(centralSchema.centralConsentRecords.gymRegistryId, centralSchema.centralGymRegistry.id)
      )
      .orderBy(desc(centralSchema.centralConsentEvents.occurredAt))
      .limit(10),
  ]);

  const items: CentralConsentRecordItem[] = rows.map((row) => ({
    id: row.id,
    subjectType: row.subjectType,
    purpose: row.purpose as CentralConsentPurpose,
    status: row.status as CentralConsentStatus,
    collectionSource: row.collectionSource,
    policyVersion: row.policyVersion ?? null,
    recordingActor: row.recordingActor,
    evidenceRef: row.evidenceRef ?? null,
    legalBasisNote: row.legalBasisNote ?? null,
    recordedAt: row.recordedAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
    withdrawnAt: row.withdrawnAt ? row.withdrawnAt.toISOString() : null,
    historyEventCount: Number(row.historyEventCount ?? 0),
    memberRef: row.memberId
      ? {
          id: row.memberId,
          externalMemberId: row.externalMemberId!,
          membershipStatus: row.membershipStatus!,
          memberAppEnrolled: Boolean(row.memberAppEnrolled),
          deletionRequestedAt: row.deletionRequestedAt
            ? row.deletionRequestedAt.toISOString()
            : null,
          anonymizedAt: row.anonymizedAt ? row.anonymizedAt.toISOString() : null,
        }
      : null,
    gym: row.gymId
      ? {
          id: row.gymId,
          gymName: row.gymName!,
          externalGymId: row.externalGymId!,
          city: row.gymCity ?? null,
          country: row.gymCountry ?? null,
        }
      : null,
    owner: row.ownerId
      ? {
          id: row.ownerId,
          fullName: row.ownerFullName!,
          accountStatus: row.ownerAccountStatus!,
        }
      : null,
  }));

  return {
    items,
    total: Number(countRows[0]?.total ?? 0),
    limit,
    offset,
    recentEvents: recentEventRows.map((ev) => ({
      id: ev.id,
      consentRecordId: ev.consentRecordId,
      purpose: ev.purpose as CentralConsentPurpose,
      previousStatus: (ev.previousStatus as CentralConsentStatus | null) ?? null,
      newStatus: ev.newStatus as CentralConsentStatus,
      collectionSource: ev.collectionSource,
      policyVersion: ev.policyVersion ?? null,
      occurredAt: ev.occurredAt.toISOString(),
      externalMemberId: ev.externalMemberId ?? null,
      gymName: ev.gymName ?? null,
    })),
  };
}

export async function getCentralConsentById(
  id: string,
  options: { includeHistory: boolean },
  db: CentralDatabase = getCentralDatabase()
): Promise<CentralConsentDetailResponse> {
  const rows = await db
    .select({
      id: centralSchema.centralConsentRecords.id,
      subjectType: centralSchema.centralConsentRecords.subjectType,
      purpose: centralSchema.centralConsentRecords.purpose,
      status: centralSchema.centralConsentRecords.status,
      collectionSource: centralSchema.centralConsentRecords.collectionSource,
      policyVersion: centralSchema.centralConsentRecords.policyVersion,
      recordingActor: centralSchema.centralConsentRecords.recordingActor,
      evidenceRef: centralSchema.centralConsentRecords.evidenceRef,
      legalBasisNote: centralSchema.centralConsentRecords.legalBasisNote,
      recordedAt: centralSchema.centralConsentRecords.recordedAt,
      updatedAt: centralSchema.centralConsentRecords.updatedAt,
      withdrawnAt: centralSchema.centralConsentRecords.withdrawnAt,
      memberId: centralSchema.centralMemberDirectory.id,
      externalMemberId: centralSchema.centralMemberDirectory.externalMemberId,
      membershipStatus: centralSchema.centralMemberDirectory.membershipStatus,
      memberAppEnrolled: centralSchema.centralMemberDirectory.memberAppEnrolled,
      deletionRequestedAt: centralSchema.centralMemberDirectory.deletionRequestedAt,
      anonymizedAt: centralSchema.centralMemberDirectory.anonymizedAt,
      gymId: centralSchema.centralGymRegistry.id,
      gymName: centralSchema.centralGymRegistry.gymName,
      externalGymId: centralSchema.centralGymRegistry.externalGymId,
      gymCity: centralSchema.centralGymRegistry.city,
      gymCountry: centralSchema.centralGymRegistry.country,
      ownerId: centralSchema.centralOwnerAccounts.id,
      ownerFullName: centralSchema.centralOwnerAccounts.fullName,
      ownerAccountStatus: centralSchema.centralOwnerAccounts.accountStatus,
    })
    .from(centralSchema.centralConsentRecords)
    .leftJoin(
      centralSchema.centralMemberDirectory,
      eq(
        centralSchema.centralConsentRecords.memberDirectoryId,
        centralSchema.centralMemberDirectory.id
      )
    )
    .leftJoin(
      centralSchema.centralGymRegistry,
      eq(centralSchema.centralConsentRecords.gymRegistryId, centralSchema.centralGymRegistry.id)
    )
    .leftJoin(
      centralSchema.centralOwnerAccounts,
      eq(
        centralSchema.centralConsentRecords.ownerAccountId,
        centralSchema.centralOwnerAccounts.id
      )
    )
    .where(eq(centralSchema.centralConsentRecords.id, id))
    .limit(1);

  const row = rows[0];
  if (!row) {
    throw AppError.notFound('Consent record not found');
  }

  const eventsRows = options.includeHistory
    ? await db
        .select()
        .from(centralSchema.centralConsentEvents)
        .where(eq(centralSchema.centralConsentEvents.consentRecordId, id))
        .orderBy(desc(centralSchema.centralConsentEvents.occurredAt))
    : [];

  const countRows = await db
    .select({ count: sql<number>`count(*)::int` })
    .from(centralSchema.centralConsentEvents)
    .where(eq(centralSchema.centralConsentEvents.consentRecordId, id));

  return {
    record: {
      id: row.id,
      subjectType: row.subjectType,
      purpose: row.purpose as CentralConsentPurpose,
      status: row.status as CentralConsentStatus,
      collectionSource: row.collectionSource,
      policyVersion: row.policyVersion ?? null,
      recordingActor: row.recordingActor,
      evidenceRef: row.evidenceRef ?? null,
      legalBasisNote: row.legalBasisNote ?? null,
      recordedAt: row.recordedAt.toISOString(),
      updatedAt: row.updatedAt.toISOString(),
      withdrawnAt: row.withdrawnAt ? row.withdrawnAt.toISOString() : null,
      historyEventCount: Number(countRows[0]?.count ?? 0),
      memberRef: row.memberId
        ? {
            id: row.memberId,
            externalMemberId: row.externalMemberId!,
            membershipStatus: row.membershipStatus!,
            memberAppEnrolled: Boolean(row.memberAppEnrolled),
            deletionRequestedAt: row.deletionRequestedAt
              ? row.deletionRequestedAt.toISOString()
              : null,
            anonymizedAt: row.anonymizedAt ? row.anonymizedAt.toISOString() : null,
          }
        : null,
      gym: row.gymId
        ? {
            id: row.gymId,
            gymName: row.gymName!,
            externalGymId: row.externalGymId!,
            city: row.gymCity ?? null,
            country: row.gymCountry ?? null,
          }
        : null,
      owner: row.ownerId
        ? {
            id: row.ownerId,
            fullName: row.ownerFullName!,
            accountStatus: row.ownerAccountStatus!,
          }
        : null,
    },
    events: eventsRows.map((ev) => ({
      id: ev.id,
      consentRecordId: ev.consentRecordId,
      purpose: ev.purpose as CentralConsentPurpose,
      previousStatus: (ev.previousStatus as CentralConsentStatus | null) ?? null,
      newStatus: ev.newStatus as CentralConsentStatus,
      collectionSource: ev.collectionSource,
      policyVersion: ev.policyVersion ?? null,
      recordingActor: ev.recordingActor,
      evidenceRef: ev.evidenceRef ?? null,
      changeReason: ev.changeReason ?? null,
      occurredAt: ev.occurredAt.toISOString(),
    })),
    historyIncluded: options.includeHistory,
    legalReviewFlags: CONSENT_LEGAL_REVIEW_FLAGS,
  };
}
