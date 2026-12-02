/**
 * GymDeck Central — Phase D7: Content Management Schema
 */

import {
  pgTable,
  uuid,
  varchar,
  text,
  integer,
  timestamp,
  jsonb,
  uniqueIndex,
  index,
} from 'drizzle-orm/pg-core';
import { centralAdminUsers } from './auth';

export const centralContentItems = pgTable(
  'central_content_items',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    contentKey: varchar('content_key', { length: 100 }).notNull().unique(),
    title: varchar('title', { length: 200 }).notNull(),
    summary: text('summary'),
    category: varchar('category', { length: 40 }).notNull(),
    status: varchar('status', { length: 30 }).notNull().default('DRAFT'),
    locale: varchar('locale', { length: 16 }).notNull().default('en-IN'),
    currentVersion: integer('current_version').notNull().default(1),
    bodyBlocks: jsonb('body_blocks').$type<Array<Record<string, unknown>>>().notNull().default([]),
    targetApplications: jsonb('target_applications').$type<string[]>().notNull().default([]),
    targetPlatforms: jsonb('target_platforms').$type<string[]>().notNull().default([]),
    minAppVersion: varchar('min_app_version', { length: 40 }),
    maxAppVersion: varchar('max_app_version', { length: 40 }),
    releaseTrack: varchar('release_track', { length: 40 }),
    startsAt: timestamp('starts_at', { withTimezone: true }),
    endsAt: timestamp('ends_at', { withTimezone: true }),
    createdByAdminId: uuid('created_by_admin_id').references(() => centralAdminUsers.id, {
      onDelete: 'set null',
    }),
    reviewedByAdminId: uuid('reviewed_by_admin_id').references(() => centralAdminUsers.id, {
      onDelete: 'set null',
    }),
    reviewedAt: timestamp('reviewed_at', { withTimezone: true }),
    approvedByAdminId: uuid('approved_by_admin_id').references(() => centralAdminUsers.id, {
      onDelete: 'set null',
    }),
    approvedAt: timestamp('approved_at', { withTimezone: true }),
    publishedByAdminId: uuid('published_by_admin_id').references(() => centralAdminUsers.id, {
      onDelete: 'set null',
    }),
    publishedAt: timestamp('published_at', { withTimezone: true }),
    pausedByAdminId: uuid('paused_by_admin_id').references(() => centralAdminUsers.id, {
      onDelete: 'set null',
    }),
    pausedAt: timestamp('paused_at', { withTimezone: true }),
    archivedByAdminId: uuid('archived_by_admin_id').references(() => centralAdminUsers.id, {
      onDelete: 'set null',
    }),
    archivedAt: timestamp('archived_at', { withTimezone: true }),
    rejectionReason: text('rejection_reason'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    statusCatIdx: index('central_content_items_status_cat_idx').on(
      table.status,
      table.category,
      table.locale
    ),
  })
);

export const centralContentVersions = pgTable(
  'central_content_versions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    contentItemId: uuid('content_item_id')
      .notNull()
      .references(() => centralContentItems.id, { onDelete: 'cascade' }),
    versionNumber: integer('version_number').notNull(),
    title: varchar('title', { length: 200 }).notNull(),
    summary: text('summary'),
    bodyBlocks: jsonb('body_blocks').$type<Array<Record<string, unknown>>>().notNull().default([]),
    actorAdminId: uuid('actor_admin_id').references(() => centralAdminUsers.id, {
      onDelete: 'set null',
    }),
    actorEmail: varchar('actor_email', { length: 255 }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    itemVerIdx: uniqueIndex('central_content_versions_item_ver_uidx').on(
      table.contentItemId,
      table.versionNumber
    ),
  })
);

export const centralContentLifecycleEvents = pgTable(
  'central_content_lifecycle_events',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    contentItemId: uuid('content_item_id')
      .notNull()
      .references(() => centralContentItems.id, { onDelete: 'cascade' }),
    fromStatus: varchar('from_status', { length: 30 }),
    toStatus: varchar('to_status', { length: 30 }).notNull(),
    actorAdminId: uuid('actor_admin_id').references(() => centralAdminUsers.id, {
      onDelete: 'set null',
    }),
    actorEmail: varchar('actor_email', { length: 255 }),
    actorRoleKey: varchar('actor_role_key', { length: 50 }),
    note: text('note'),
    occurredAt: timestamp('occurred_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    itemOccurredIdx: index('central_content_lifecycle_item_idx').on(
      table.contentItemId,
      table.occurredAt
    ),
  })
);
