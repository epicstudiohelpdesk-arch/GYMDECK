/**
 * GymDeck Central — Applications & Store Lifecycle Registry Schema
 */

import {
  pgTable,
  uuid,
  varchar,
  text,
  boolean,
  integer,
  timestamp,
  jsonb,
  uniqueIndex,
  index,
} from 'drizzle-orm/pg-core';
import { centralAdminUsers } from './auth';

export const centralApplications = pgTable(
  'central_applications',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    applicationKey: varchar('application_key', { length: 40 }).notNull(), // DESKTOP | OWNER_MOBILE | MEMBER_MOBILE
    displayName: varchar('display_name', { length: 120 }).notNull(),
    description: text('description').notNull(),
    primaryStore: varchar('primary_store', { length: 40 }).notNull(), // MICROSOFT_STORE | GOOGLE_PLAY
    supportedPlatforms: jsonb('supported_platforms').$type<string[]>().notNull().default([]),
    storeIdentifier: varchar('store_identifier', { length: 180 }),
    storeListingUrl: text('store_listing_url'),
    lifecycleState: varchar('lifecycle_state', { length: 40 })
      .notNull()
      .default('IN_DEVELOPMENT'), // IN_DEVELOPMENT | INTERNAL_TESTING | CLOSED_TESTING | STORE_REVIEW | PUBLISHED | DEPRECATED
    isPubliclyPublished: boolean('is_publicly_published').notNull().default(false),
    currentProductionVersion: varchar('current_production_version', { length: 40 }),
    minimumSupportedVersion: varchar('minimum_supported_version', { length: 40 }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    appKeyIdx: uniqueIndex('central_applications_key_uidx').on(table.applicationKey),
  })
);

export const centralAppReleases = pgTable(
  'central_app_releases',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    applicationId: uuid('application_id')
      .notNull()
      .references(() => centralApplications.id, { onDelete: 'cascade' }),
    applicationKey: varchar('application_key', { length: 40 }).notNull(),
    distributionChannel: varchar('distribution_channel', { length: 40 }).notNull(), // MICROSOFT_STORE | GOOGLE_PLAY | DIRECT_MSI | APK_SIDELOAD
    releaseTrack: varchar('release_track', { length: 30 }).notNull(), // DEV | INTERNAL | CLOSED_TEST | PRODUCTION
    platform: varchar('platform', { length: 30 }).notNull(), // WINDOWS | MACOS | LINUX | ANDROID | IOS
    version: varchar('version', { length: 40 }).notNull(),
    buildNumber: integer('build_number').notNull(),
    lifecycleStage: varchar('lifecycle_stage', { length: 40 }).notNull(), // IN_DEVELOPMENT | INTERNAL_TESTING | CLOSED_TEST | READY_FOR_SUBMISSION | SUBMITTED | UNDER_REVIEW | APPROVED | PUBLISHED | HALTED
    storeSubmissionRef: varchar('store_submission_ref', { length: 120 }),
    artifactSha256: varchar('artifact_sha256', { length: 64 }),
    releaseNotes: text('release_notes'),
    rolloutPercentage: integer('rollout_percentage').notNull().default(0),
    isMandatoryUpdate: boolean('is_mandatory_update').notNull().default(false),
    submittedAt: timestamp('submitted_at', { withTimezone: true }),
    publishedAt: timestamp('published_at', { withTimezone: true }),
    createdByAdminId: uuid('created_by_admin_id').references(() => centralAdminUsers.id, {
      onDelete: 'set null',
    }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    appVersionTrackIdx: uniqueIndex('central_app_releases_unique_build_uidx').on(
      table.applicationKey,
      table.platform,
      table.releaseTrack,
      table.version,
      table.buildNumber
    ),
    appStageIdx: index('central_app_releases_app_stage_idx').on(
      table.applicationKey,
      table.lifecycleStage
    ),
  })
);
