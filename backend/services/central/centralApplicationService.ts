/**
 * GymDeck Central — Application Lifecycle & Store Release Registry Service
 */

import { eq, and, desc, asc } from 'drizzle-orm';
import { AppError } from '../../shared/errors';
import { CentralDatabase, getCentralDatabase, centralSchema } from '../../shared/central-database';
import { recordCentralAuditLog } from './centralAuditService';
import { RequestMetadata } from './centralAuthService';

export type CentralApplicationKey = 'DESKTOP' | 'OWNER_MOBILE' | 'MEMBER_MOBILE';
export type CentralReleaseTrack = 'DEV' | 'INTERNAL' | 'CLOSED_TEST' | 'PRODUCTION';
export type CentralReleaseStage =
  | 'IN_DEVELOPMENT'
  | 'INTERNAL_TESTING'
  | 'CLOSED_TEST'
  | 'READY_FOR_SUBMISSION'
  | 'SUBMITTED'
  | 'UNDER_REVIEW'
  | 'APPROVED'
  | 'PUBLISHED'
  | 'HALTED';

export async function listCentralApplicationsWithReleases(
  db: CentralDatabase = getCentralDatabase()
) {
  const apps = await db
    .select()
    .from(centralSchema.centralApplications)
    .orderBy(asc(centralSchema.centralApplications.applicationKey));

  const releases = await db
    .select()
    .from(centralSchema.centralAppReleases)
    .orderBy(desc(centralSchema.centralAppReleases.createdAt));

  return apps.map((app) => {
    const appReleases = releases.filter((r) => r.applicationKey === app.applicationKey);
    const latestByTrack: Record<string, typeof appReleases[number] | null> = {
      DEV: null,
      INTERNAL: null,
      CLOSED_TEST: null,
      PRODUCTION: null,
    };

    for (const rel of appReleases) {
      if (!latestByTrack[rel.releaseTrack]) {
        latestByTrack[rel.releaseTrack] = rel;
      }
    }

    return {
      ...app,
      totalReleasesCount: appReleases.length,
      latestByTrack,
    };
  });
}

export async function listReleasesForApplication(
  applicationKey: CentralApplicationKey,
  filters: { releaseTrack?: string; platform?: string } = {},
  db: CentralDatabase = getCentralDatabase()
) {
  const [app] = await db
    .select()
    .from(centralSchema.centralApplications)
    .where(eq(centralSchema.centralApplications.applicationKey, applicationKey))
    .limit(1);

  if (!app) {
    throw AppError.notFound(`Unknown Central application: ${applicationKey}`);
  }

  const conditions = [eq(centralSchema.centralAppReleases.applicationKey, applicationKey)];
  if (filters.releaseTrack) {
    conditions.push(eq(centralSchema.centralAppReleases.releaseTrack, filters.releaseTrack));
  }
  if (filters.platform) {
    conditions.push(eq(centralSchema.centralAppReleases.platform, filters.platform));
  }

  const releases = await db
    .select()
    .from(centralSchema.centralAppReleases)
    .where(and(...conditions))
    .orderBy(desc(centralSchema.centralAppReleases.buildNumber), desc(centralSchema.centralAppReleases.createdAt));

  return { application: app, releases };
}

export async function createApplicationRelease(
  input: {
    applicationKey: CentralApplicationKey;
    distributionChannel: 'MICROSOFT_STORE' | 'GOOGLE_PLAY' | 'DIRECT_MSI' | 'APK_SIDELOAD';
    releaseTrack: CentralReleaseTrack;
    platform: 'WINDOWS' | 'MACOS' | 'LINUX' | 'ANDROID' | 'IOS';
    version: string;
    buildNumber: number;
    lifecycleStage?: CentralReleaseStage;
    storeSubmissionRef?: string;
    artifactSha256?: string;
    releaseNotes?: string;
    rolloutPercentage?: number;
    isMandatoryUpdate?: boolean;
  },
  actor: { adminUserId: string; email: string; roleKey: string },
  meta: RequestMetadata,
  db: CentralDatabase = getCentralDatabase()
) {
  const [app] = await db
    .select()
    .from(centralSchema.centralApplications)
    .where(eq(centralSchema.centralApplications.applicationKey, input.applicationKey))
    .limit(1);

  if (!app) {
    throw AppError.notFound(`Unknown Central application: ${input.applicationKey}`);
  }

  if (!app.supportedPlatforms.includes(input.platform)) {
    throw AppError.validation(
      `Platform ${input.platform} is not configured for ${input.applicationKey}`
    );
  }

  const stage = input.lifecycleStage ?? 'IN_DEVELOPMENT';
  if (stage === 'PUBLISHED' && input.releaseTrack === 'PRODUCTION') {
    throw AppError.validation(
      'New release records cannot skip directly to PRODUCTION PUBLISHED on creation; transition through review stages explicitly.'
    );
  }

  const [created] = await db
    .insert(centralSchema.centralAppReleases)
    .values({
      applicationId: app.id,
      applicationKey: app.applicationKey,
      distributionChannel: input.distributionChannel,
      releaseTrack: input.releaseTrack,
      platform: input.platform,
      version: input.version.trim(),
      buildNumber: input.buildNumber,
      lifecycleStage: stage,
      storeSubmissionRef: input.storeSubmissionRef ?? null,
      artifactSha256: input.artifactSha256 ?? null,
      releaseNotes: input.releaseNotes ?? null,
      rolloutPercentage: input.rolloutPercentage ?? 0,
      isMandatoryUpdate: input.isMandatoryUpdate ?? false,
      createdByAdminId: actor.adminUserId,
    })
    .returning();

  if (!created) {
    throw AppError.internal('Failed to register application release');
  }

  await recordCentralAuditLog(
    {
      actorAdminId: actor.adminUserId,
      actorEmail: actor.email,
      actorRoleKey: actor.roleKey,
      action: 'CENTRAL_APP_RELEASE_CREATED',
      resourceType: 'central_app_release',
      resourceId: created.id,
      outcome: 'SUCCESS',
      requestId: meta.requestId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      metadata: {
        applicationKey: created.applicationKey,
        distributionChannel: created.distributionChannel,
        releaseTrack: created.releaseTrack,
        platform: created.platform,
        version: created.version,
        buildNumber: created.buildNumber,
        lifecycleStage: created.lifecycleStage,
      },
    },
    db
  );

  return created;
}

const STAGE_TO_APP_STATE: Partial<Record<CentralReleaseStage, string>> = {
  IN_DEVELOPMENT: 'IN_DEVELOPMENT',
  INTERNAL_TESTING: 'INTERNAL_TESTING',
  CLOSED_TEST: 'CLOSED_TESTING',
  SUBMITTED: 'STORE_REVIEW',
  UNDER_REVIEW: 'STORE_REVIEW',
  PUBLISHED: 'PUBLISHED',
};

export async function updateApplicationReleaseStage(
  input: {
    applicationKey: CentralApplicationKey;
    releaseId: string;
    lifecycleStage: CentralReleaseStage;
    storeSubmissionRef?: string;
    rolloutPercentage?: number;
    releaseNotes?: string;
  },
  actor: { adminUserId: string; email: string; roleKey: string },
  meta: RequestMetadata,
  db: CentralDatabase = getCentralDatabase()
) {
  const [existing] = await db
    .select()
    .from(centralSchema.centralAppReleases)
    .where(
      and(
        eq(centralSchema.centralAppReleases.id, input.releaseId),
        eq(centralSchema.centralAppReleases.applicationKey, input.applicationKey)
      )
    )
    .limit(1);

  if (!existing) {
    throw AppError.notFound('Application release record not found');
  }

  const now = new Date();
  const isSubmitted =
    input.lifecycleStage === 'SUBMITTED' || input.lifecycleStage === 'UNDER_REVIEW';
  const isPublished = input.lifecycleStage === 'PUBLISHED';

  const [updated] = await db.transaction(async (tx) => {
    const [rel] = await tx
      .update(centralSchema.centralAppReleases)
      .set({
        lifecycleStage: input.lifecycleStage,
        ...(input.storeSubmissionRef !== undefined
          ? { storeSubmissionRef: input.storeSubmissionRef }
          : {}),
        ...(input.rolloutPercentage !== undefined
          ? { rolloutPercentage: input.rolloutPercentage }
          : {}),
        ...(input.releaseNotes !== undefined ? { releaseNotes: input.releaseNotes } : {}),
        ...(isSubmitted && !existing.submittedAt ? { submittedAt: now } : {}),
        ...(isPublished && !existing.publishedAt ? { publishedAt: now } : {}),
        updatedAt: now,
      })
      .where(eq(centralSchema.centralAppReleases.id, existing.id))
      .returning();

    const mappedAppState = STAGE_TO_APP_STATE[input.lifecycleStage];
    if (mappedAppState) {
      const appPatch: Partial<typeof centralSchema.centralApplications.$inferInsert> = {
        lifecycleState: mappedAppState,
        updatedAt: now,
      };
      if (isPublished && existing.releaseTrack === 'PRODUCTION') {
        appPatch.isPubliclyPublished = true;
        appPatch.currentProductionVersion = existing.version;
      }
      await tx
        .update(centralSchema.centralApplications)
        .set(appPatch)
        .where(eq(centralSchema.centralApplications.id, existing.applicationId));
    }

    return [rel];
  });

  await recordCentralAuditLog(
    {
      actorAdminId: actor.adminUserId,
      actorEmail: actor.email,
      actorRoleKey: actor.roleKey,
      action: 'CENTRAL_APP_RELEASE_STAGE_UPDATED',
      resourceType: 'central_app_release',
      resourceId: existing.id,
      outcome: 'SUCCESS',
      requestId: meta.requestId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      metadata: {
        applicationKey: existing.applicationKey,
        previousStage: existing.lifecycleStage,
        nextStage: input.lifecycleStage,
        releaseTrack: existing.releaseTrack,
        version: existing.version,
      },
    },
    db
  );

  return updated;
}
