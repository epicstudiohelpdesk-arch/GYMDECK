import { pgTable, uuid, varchar, timestamp, index } from 'drizzle-orm/pg-core';
import { centralGymRegistry, centralMemberDirectory, centralOwnerAccounts } from './registry';

export const CENTRAL_CONSENT_PURPOSES = [
  'GYM_OPERATIONAL',
  'GYM_PROMOTIONAL',
  'GYMDECK_PROMOTIONAL',
  'MEMBER_APP_NOTIFICATIONS',
] as const;

export type CentralConsentPurpose = (typeof CENTRAL_CONSENT_PURPOSES)[number];

export const CENTRAL_CONSENT_STATUSES = ['GRANTED', 'DENIED', 'WITHDRAWN', 'UNKNOWN'] as const;

export type CentralConsentStatus = (typeof CENTRAL_CONSENT_STATUSES)[number];

export const centralConsentRecords = pgTable(
  'central_consent_records',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    ownerAccountId: uuid('owner_account_id').references(() => centralOwnerAccounts.id, {
      onDelete: 'set null',
    }),
    gymRegistryId: uuid('gym_registry_id').references(() => centralGymRegistry.id, {
      onDelete: 'set null',
    }),
    memberDirectoryId: uuid('member_directory_id').references(() => centralMemberDirectory.id, {
      onDelete: 'cascade',
    }),
    subjectType: varchar('subject_type', { length: 30 }).notNull().default('MEMBER'),
    purpose: varchar('purpose', { length: 48 }).notNull(),
    status: varchar('status', { length: 24 }).notNull().default('UNKNOWN'),
    collectionSource: varchar('collection_source', { length: 64 }).notNull(),
    policyVersion: varchar('policy_version', { length: 64 }),
    recordingActor: varchar('recording_actor', { length: 120 }).notNull(),
    evidenceRef: varchar('evidence_ref', { length: 255 }),
    legalBasisNote: varchar('legal_basis_note', { length: 255 }),
    recordedAt: timestamp('recorded_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
    withdrawnAt: timestamp('withdrawn_at', { withTimezone: true }),
  },
  (table) => ({
    purposeStatusIdx: index('central_consent_records_purpose_status_idx').on(
      table.purpose,
      table.status
    ),
    gymIdx: index('central_consent_records_gym_idx').on(table.gymRegistryId),
    recordedIdx: index('central_consent_records_recorded_idx').on(table.recordedAt),
  })
);

export const centralConsentEvents = pgTable(
  'central_consent_events',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    consentRecordId: uuid('consent_record_id')
      .notNull()
      .references(() => centralConsentRecords.id, { onDelete: 'cascade' }),
    purpose: varchar('purpose', { length: 48 }).notNull(),
    previousStatus: varchar('previous_status', { length: 24 }),
    newStatus: varchar('new_status', { length: 24 }).notNull(),
    collectionSource: varchar('collection_source', { length: 64 }).notNull(),
    policyVersion: varchar('policy_version', { length: 64 }),
    recordingActor: varchar('recording_actor', { length: 120 }).notNull(),
    evidenceRef: varchar('evidence_ref', { length: 255 }),
    changeReason: varchar('change_reason', { length: 255 }),
    occurredAt: timestamp('occurred_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    recordOccurredIdx: index('central_consent_events_record_occurred_idx').on(
      table.consentRecordId,
      table.occurredAt
    ),
    purposeOccurredIdx: index('central_consent_events_purpose_occurred_idx').on(
      table.purpose,
      table.occurredAt
    ),
  })
);
