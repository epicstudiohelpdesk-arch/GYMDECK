/**
 * GymDeck Central — Promotional Campaigns, Placements & Delivery Telemetry Schema
 */

import {
  pgTable,
  uuid,
  varchar,
  text,
  boolean,
  integer,
  bigint,
  timestamp,
  jsonb,
  uniqueIndex,
  index,
} from 'drizzle-orm/pg-core';
import { centralAdminUsers } from './auth';
import { centralApplications } from './applications';

export const centralAdTemplates = pgTable(
  'central_ad_templates',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    templateKey: varchar('template_key', { length: 80 }).notNull(),
    name: varchar('name', { length: 150 }).notNull(),
    layoutType: varchar('layout_type', { length: 40 }).notNull(), // BANNER | CARD | MODAL | INLINE_NOTICE
    schemaVersion: integer('schema_version').notNull().default(1),
    slotSchema: jsonb('slot_schema').$type<Record<string, unknown>>().notNull().default({}),
    isActive: boolean('is_active').notNull().default(true),
    createdByAdminId: uuid('created_by_admin_id').references(() => centralAdminUsers.id, {
      onDelete: 'set null',
    }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    keyIdx: uniqueIndex('central_ad_templates_key_uidx').on(table.templateKey),
  })
);

export const centralPromotionalPlacements = pgTable(
  'central_promotional_placements',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    applicationId: uuid('application_id')
      .notNull()
      .references(() => centralApplications.id, { onDelete: 'cascade' }),
    applicationKey: varchar('application_key', { length: 40 }).notNull(),
    placementKey: varchar('placement_key', { length: 80 }).notNull(),
    displayName: varchar('display_name', { length: 150 }).notNull(),
    supportedLayouts: jsonb('supported_layouts').$type<string[]>().notNull().default([]),
    isEnabled: boolean('is_enabled').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    appPlacementIdx: uniqueIndex('central_promo_placements_app_key_uidx').on(
      table.applicationKey,
      table.placementKey
    ),
  })
);

export const centralAdCreatives = pgTable(
  'central_ad_creatives',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    templateId: uuid('template_id')
      .notNull()
      .references(() => centralAdTemplates.id, { onDelete: 'restrict' }),
    creativeName: varchar('creative_name', { length: 150 }).notNull(),
    headline: varchar('headline', { length: 160 }).notNull(),
    bodyCopy: text('body_copy'),
    ctaLabel: varchar('cta_label', { length: 60 }),
    ctaTargetUrl: text('cta_target_url'),
    mediaUrl: text('media_url'),
    themeTokens: jsonb('theme_tokens').$type<Record<string, unknown>>().notNull().default({}),
    status: varchar('status', { length: 30 }).notNull().default('DRAFT'), // DRAFT | APPROVED | ARCHIVED
    createdByAdminId: uuid('created_by_admin_id').references(() => centralAdminUsers.id, {
      onDelete: 'set null',
    }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    templateIdx: index('central_ad_creatives_template_idx').on(table.templateId),
  })
);

export const centralAdCampaigns = pgTable(
  'central_ad_campaigns',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    campaignKey: varchar('campaign_key', { length: 80 }).notNull(),
    name: varchar('name', { length: 160 }).notNull(),
    creativeId: uuid('creative_id')
      .notNull()
      .references(() => centralAdCreatives.id, { onDelete: 'restrict' }),
    status: varchar('status', { length: 30 }).notNull().default('DRAFT'), // DRAFT | PENDING_REVIEW | APPROVED | SCHEDULED | PUBLISHED | PAUSED | EXPIRED | REJECTED | ARCHIVED
    priority: integer('priority').notNull().default(100),
    startsAt: timestamp('starts_at', { withTimezone: true }),
    endsAt: timestamp('ends_at', { withTimezone: true }),
    targetingRules: jsonb('targeting_rules').$type<Record<string, unknown>>().notNull().default({}),
    description: text('description'),
    objective: varchar('objective', { length: 120 }),
    campaignType: varchar('campaign_type', { length: 60 }).notNull().default('PROMOTIONAL'),
    timezone: varchar('timezone', { length: 64 }).notNull().default('UTC'),
    releaseTrack: varchar('release_track', { length: 40 }),
    frequencyCap: jsonb('frequency_cap').$type<Record<string, unknown>>().notNull().default({}),
    consentPurpose: varchar('consent_purpose', { length: 64 }).notNull().default('GYMDECK_PROMOTIONAL'),
    submittedByAdminId: uuid('submitted_by_admin_id').references(() => centralAdminUsers.id, {
      onDelete: 'set null',
    }),
    submittedAt: timestamp('submitted_at', { withTimezone: true }),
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
    assetMetadata: jsonb('asset_metadata').$type<Record<string, unknown>>().notNull().default({}),
    createdByAdminId: uuid('created_by_admin_id').references(() => centralAdminUsers.id, {
      onDelete: 'set null',
    }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    campaignKeyIdx: uniqueIndex('central_ad_campaigns_key_uidx').on(table.campaignKey),
    statusWindowIdx: index('central_ad_campaigns_status_idx').on(
      table.status,
      table.startsAt,
      table.endsAt
    ),
  })
);

export const centralCampaignDistributions = pgTable(
  'central_campaign_distributions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    campaignId: uuid('campaign_id')
      .notNull()
      .references(() => centralAdCampaigns.id, { onDelete: 'cascade' }),
    applicationKey: varchar('application_key', { length: 40 }).notNull(),
    placementKey: varchar('placement_key', { length: 80 }).notNull(),
    minAppVersion: varchar('min_app_version', { length: 40 }),
    maxAppVersion: varchar('max_app_version', { length: 40 }),
    platforms: jsonb('platforms').$type<string[]>().notNull().default([]),
    isEnabled: boolean('is_enabled').notNull().default(true),
    status: varchar('status', { length: 30 }).notNull().default('DRAFT'),
    releaseTrack: varchar('release_track', { length: 40 }),
    environment: varchar('environment', { length: 20 }).notNull().default('PRODUCTION'),
    startsAt: timestamp('starts_at', { withTimezone: true }),
    endsAt: timestamp('ends_at', { withTimezone: true }),
    manifestVersion: bigint('manifest_version', { mode: 'number' }).notNull().default(1),
    signingKeyId: varchar('signing_key_id', { length: 64 }),
    createdByAdminId: uuid('created_by_admin_id').references(() => centralAdminUsers.id, {
      onDelete: 'set null',
    }),
    activatedByAdminId: uuid('activated_by_admin_id').references(() => centralAdminUsers.id, {
      onDelete: 'set null',
    }),
    activatedAt: timestamp('activated_at', { withTimezone: true }),
    pausedByAdminId: uuid('paused_by_admin_id').references(() => centralAdminUsers.id, {
      onDelete: 'set null',
    }),
    pausedAt: timestamp('paused_at', { withTimezone: true }),
    revokedByAdminId: uuid('revoked_by_admin_id').references(() => centralAdminUsers.id, {
      onDelete: 'set null',
    }),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
    revokeReason: text('revoke_reason'),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    campaignPlacementIdx: uniqueIndex('central_campaign_dist_unique_uidx').on(
      table.campaignId,
      table.applicationKey,
      table.placementKey
    ),
    appPlacementIdx: index('central_campaign_dist_app_placement_idx').on(
      table.applicationKey,
      table.placementKey
    ),
  })
);

export const centralCampaignDeliveryEvents = pgTable(
  'central_campaign_delivery_events',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    eventId: varchar('event_id', { length: 128 }).notNull(),
    campaignId: uuid('campaign_id')
      .notNull()
      .references(() => centralAdCampaigns.id, { onDelete: 'cascade' }),
    applicationKey: varchar('application_key', { length: 40 }).notNull(),
    placementKey: varchar('placement_key', { length: 80 }).notNull(),
    installationId: varchar('installation_id', { length: 128 }),
    platform: varchar('platform', { length: 30 }).notNull(),
    appVersion: varchar('app_version', { length: 40 }).notNull(),
    eventType: varchar('event_type', { length: 40 }).notNull(), // PUBLISHED | CONFIG_DELIVERED | AD_RENDERED | AD_VIEWED | AD_CLICKED | CTA_CONVERTED | DELIVERY_FAILED
    metadata: jsonb('metadata').$type<Record<string, unknown>>().notNull().default({}),
    occurredAt: timestamp('occurred_at', { withTimezone: true }).notNull(),
    receivedAt: timestamp('received_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    eventIdIdx: uniqueIndex('central_campaign_delivery_event_uidx').on(table.eventId),
    campaignTypeIdx: index('central_campaign_delivery_campaign_type_idx').on(
      table.campaignId,
      table.eventType
    ),
  })
);

export const centralCampaignLifecycleEvents = pgTable(
  'central_campaign_lifecycle_events',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    campaignId: uuid('campaign_id')
      .notNull()
      .references(() => centralAdCampaigns.id, { onDelete: 'cascade' }),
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
    campaignOccurredIdx: index('central_campaign_lifecycle_campaign_idx').on(
      table.campaignId,
      table.occurredAt
    ),
  })
);

export const centralDistributionSigningKeys = pgTable('central_distribution_signing_keys', {
  id: uuid('id').primaryKey().defaultRandom(),
  kid: varchar('kid', { length: 64 }).notNull().unique(),
  algorithm: varchar('algorithm', { length: 20 }).notNull().default('Ed25519'),
  publicKeyPem: text('public_key_pem').notNull(),
  status: varchar('status', { length: 20 }).notNull().default('ACTIVE'),
  validFrom: timestamp('valid_from', { withTimezone: true }).defaultNow().notNull(),
  validUntil: timestamp('valid_until', { withTimezone: true }),
  revokedAt: timestamp('revoked_at', { withTimezone: true }),
  createdByAdminId: uuid('created_by_admin_id').references(() => centralAdminUsers.id, {
    onDelete: 'set null',
  }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const centralDistributionLifecycleEvents = pgTable(
  'central_distribution_lifecycle_events',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    distributionId: uuid('distribution_id')
      .notNull()
      .references(() => centralCampaignDistributions.id, { onDelete: 'cascade' }),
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
    distOccurredIdx: index('central_dist_lifecycle_dist_idx').on(
      table.distributionId,
      table.occurredAt
    ),
  })
);
