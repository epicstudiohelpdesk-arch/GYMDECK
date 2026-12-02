/**
 * GymDeck Central — Owners, Gyms & Privacy-First Member Directory Schema
 */

import {
  pgTable,
  uuid,
  varchar,
  boolean,
  integer,
  timestamp,
  jsonb,
  uniqueIndex,
  index,
} from 'drizzle-orm/pg-core';

export const centralOwnerAccounts = pgTable(
  'central_owner_accounts',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    externalOwnerId: varchar('external_owner_id', { length: 128 }),
    email: varchar('email', { length: 255 }).notNull(),
    fullName: varchar('full_name', { length: 150 }).notNull(),
    phone: varchar('phone', { length: 30 }),
    accountStatus: varchar('account_status', { length: 30 }).notNull().default('ACTIVE'),
    ownerAppEnrolled: boolean('owner_app_enrolled').notNull().default(false),
    registeredAt: timestamp('registered_at', { withTimezone: true }).defaultNow().notNull(),
    lastSeenAt: timestamp('last_seen_at', { withTimezone: true }),
    metadata: jsonb('metadata').$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    emailIdx: uniqueIndex('central_owner_accounts_email_uidx').on(table.email),
    extIdIdx: index('central_owner_accounts_ext_id_idx').on(table.externalOwnerId),
  })
);

export const centralGymRegistry = pgTable(
  'central_gym_registry',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    externalGymId: varchar('external_gym_id', { length: 128 }).notNull(),
    gymName: varchar('gym_name', { length: 200 }).notNull(),
    city: varchar('city', { length: 100 }),
    state: varchar('state', { length: 100 }),
    country: varchar('country', { length: 100 }).default('India'),
    status: varchar('status', { length: 30 }).notNull().default('ACTIVE'),
    planTier: varchar('plan_tier', { length: 50 }).default('STANDARD'),
    activeMemberCount: integer('active_member_count').notNull().default(0),
    desktopInstallCount: integer('desktop_install_count').notNull().default(0),
    lastSyncedAt: timestamp('last_synced_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    extGymIdx: uniqueIndex('central_gym_registry_ext_gym_uidx').on(table.externalGymId),
    statusIdx: index('central_gym_registry_status_idx').on(table.status),
  })
);

export const centralOwnerGymLinks = pgTable(
  'central_owner_gym_links',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    ownerAccountId: uuid('owner_account_id')
      .notNull()
      .references(() => centralOwnerAccounts.id, { onDelete: 'cascade' }),
    gymRegistryId: uuid('gym_registry_id')
      .notNull()
      .references(() => centralGymRegistry.id, { onDelete: 'cascade' }),
    relationshipRole: varchar('relationship_role', { length: 40 }).notNull().default('PRIMARY_OWNER'),
    isPrimary: boolean('is_primary').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    ownerGymUniqueIdx: uniqueIndex('central_owner_gym_links_uidx').on(
      table.ownerAccountId,
      table.gymRegistryId
    ),
  })
);

export const centralMemberDirectory = pgTable(
  'central_member_directory',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    gymRegistryId: uuid('gym_registry_id')
      .notNull()
      .references(() => centralGymRegistry.id, { onDelete: 'cascade' }),
    externalMemberId: varchar('external_member_id', { length: 128 }).notNull(),
    displayName: varchar('display_name', { length: 150 }),
    contactChannelHash: varchar('contact_channel_hash', { length: 64 }),
    membershipStatus: varchar('membership_status', { length: 30 }).notNull().default('ACTIVE'),
    memberAppEnrolled: boolean('member_app_enrolled').notNull().default(false),
    deletionRequestedAt: timestamp('deletion_requested_at', { withTimezone: true }),
    anonymizedAt: timestamp('anonymized_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    gymMemberIdx: uniqueIndex('central_member_directory_gym_member_uidx').on(
      table.gymRegistryId,
      table.externalMemberId
    ),
  })
);

export const centralMemberConsents = pgTable(
  'central_member_consents',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    memberDirectoryId: uuid('member_directory_id')
      .notNull()
      .references(() => centralMemberDirectory.id, { onDelete: 'cascade' }),
    gymOperational: boolean('gym_operational').notNull().default(true),
    gymPromotional: boolean('gym_promotional').notNull().default(false),
    gymdeckPromotional: boolean('gymdeck_promotional').notNull().default(false),
    memberAppNotifications: boolean('member_app_notifications').notNull().default(false),
    consentSource: varchar('consent_source', { length: 60 }).notNull().default('MEMBER_APP'),
    recordedAt: timestamp('recorded_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    memberUniqueIdx: uniqueIndex('central_member_consents_member_uidx').on(table.memberDirectoryId),
  })
);
