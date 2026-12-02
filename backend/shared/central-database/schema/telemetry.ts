/**
 * GymDeck Central — Devices, Installations & Isolated Telemetry Schema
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
import { centralApplications } from './applications';
import { centralGymRegistry } from './registry';

export const centralDevices = pgTable(
  'central_devices',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    deviceFingerprintHash: varchar('device_fingerprint_hash', { length: 128 }).notNull(),
    platform: varchar('platform', { length: 30 }).notNull(), // WINDOWS | MACOS | LINUX | ANDROID | IOS
    osVersion: varchar('os_version', { length: 80 }),
    deviceModel: varchar('device_model', { length: 120 }),
    architecture: varchar('architecture', { length: 40 }),
    firstSeenAt: timestamp('first_seen_at', { withTimezone: true }).defaultNow().notNull(),
    lastSeenAt: timestamp('last_seen_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    fingerprintIdx: uniqueIndex('central_devices_fingerprint_uidx').on(table.deviceFingerprintHash),
  })
);

export const centralInstallations = pgTable(
  'central_installations',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    installationId: varchar('installation_id', { length: 128 }).notNull(),
    applicationId: uuid('application_id')
      .notNull()
      .references(() => centralApplications.id, { onDelete: 'restrict' }),
    applicationKey: varchar('application_key', { length: 40 }).notNull(),
    deviceId: uuid('device_id').references(() => centralDevices.id, { onDelete: 'set null' }),
    gymRegistryId: uuid('gym_registry_id').references(() => centralGymRegistry.id, {
      onDelete: 'set null',
    }),
    externalGymId: varchar('external_gym_id', { length: 128 }),
    distributionChannel: varchar('distribution_channel', { length: 40 }).notNull(),
    releaseTrack: varchar('release_track', { length: 30 }).notNull(), // DEV | INTERNAL | CLOSED_TEST | PRODUCTION
    platform: varchar('platform', { length: 30 }).notNull(),
    appVersion: varchar('app_version', { length: 40 }).notNull(),
    buildNumber: integer('build_number'),
    status: varchar('status', { length: 30 }).notNull().default('ACTIVE'), // ACTIVE | STALE | UNINSTALLED | SUSPENDED
    isTestInstallation: boolean('is_test_installation').notNull().default(true),
    installedAt: timestamp('installed_at', { withTimezone: true }).defaultNow().notNull(),
    lastHeartbeatAt: timestamp('last_heartbeat_at', { withTimezone: true }).defaultNow().notNull(),
    lastSyncStatus: varchar('last_sync_status', { length: 40 }),
    metadata: jsonb('metadata').$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    installIdIdx: uniqueIndex('central_installations_install_id_uidx').on(table.installationId),
    appTrackIdx: index('central_installations_app_track_idx').on(
      table.applicationKey,
      table.releaseTrack
    ),
    heartbeatIdx: index('central_installations_heartbeat_idx').on(table.lastHeartbeatAt),
  })
);

export const centralTelemetryEvents = pgTable(
  'central_telemetry_events',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    eventId: varchar('event_id', { length: 128 }).notNull(),
    installationId: varchar('installation_id', { length: 128 }).notNull(),
    applicationKey: varchar('application_key', { length: 40 }).notNull(),
    releaseTrack: varchar('release_track', { length: 30 }).notNull(),
    platform: varchar('platform', { length: 30 }).notNull(),
    appVersion: varchar('app_version', { length: 40 }).notNull(),
    eventType: varchar('event_type', { length: 50 }).notNull(), // INSTALL_REGISTER | HEARTBEAT | VERSION_UPDATE | SYNC_STATUS
    isTestEvent: boolean('is_test_event').notNull().default(true),
    payload: jsonb('payload').$type<Record<string, unknown>>().notNull().default({}),
    occurredAt: timestamp('occurred_at', { withTimezone: true }).notNull(),
    receivedAt: timestamp('received_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    eventIdIdx: uniqueIndex('central_telemetry_events_event_id_uidx').on(table.eventId),
    installIdx: index('central_telemetry_events_install_idx').on(table.installationId),
  })
);

export const centralSystemHealthSnapshots = pgTable(
  'central_system_health_snapshots',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    serviceName: varchar('service_name', { length: 80 }).notNull(),
    status: varchar('status', { length: 30 }).notNull(), // HEALTHY | DEGRADED | DOWN
    latencyMs: integer('latency_ms'),
    errorRatePercent: integer('error_rate_percent'),
    details: jsonb('details').$type<Record<string, unknown>>().notNull().default({}),
    capturedAt: timestamp('captured_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    serviceCapturedIdx: index('central_health_snapshots_service_idx').on(
      table.serviceName,
      table.capturedAt
    ),
  })
);

export const centralSyncMonitorEvents = pgTable(
  'central_sync_monitor_events',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    installationId: varchar('installation_id', { length: 128 }).notNull(),
    externalGymId: varchar('external_gym_id', { length: 128 }),
    syncDirection: varchar('sync_direction', { length: 20 }).notNull(), // PUSH | PULL | RECONCILE
    outcome: varchar('outcome', { length: 30 }).notNull(), // SUCCESS | PARTIAL | FAILED
    recordsProcessed: integer('records_processed').notNull().default(0),
    durationMs: integer('duration_ms'),
    errorCode: varchar('error_code', { length: 80 }),
    observedAt: timestamp('observed_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    installObservedIdx: index('central_sync_monitor_install_idx').on(
      table.installationId,
      table.observedAt
    ),
  })
);

export const centralInstallationCredentials = pgTable(
  'central_installation_credentials',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    installationId: varchar('installation_id', { length: 128 }).notNull(),
    credentialKid: varchar('credential_kid', { length: 64 }).notNull(),
    publicKeyPem: text('public_key_pem').notNull(),
    status: varchar('status', { length: 20 }).notNull().default('ACTIVE'),
    enrolledAt: timestamp('enrolled_at', { withTimezone: true }).defaultNow().notNull(),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
  },
  (table) => ({
    instKidIdx: uniqueIndex('central_inst_creds_inst_kid_uidx').on(
      table.installationId,
      table.credentialKid
    ),
  })
);

export const centralInstallationRequestNonces = pgTable(
  'central_installation_request_nonces',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    installationId: varchar('installation_id', { length: 128 }).notNull(),
    nonce: varchar('nonce', { length: 128 }).notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    instNonceIdx: uniqueIndex('central_inst_nonces_uidx').on(table.installationId, table.nonce),
  })
);

export const centralInstallationEnrollmentTokens = pgTable(
  'central_installation_enrollment_tokens',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    installationId: varchar('installation_id', { length: 128 }).notNull(),
    credentialKid: varchar('credential_kid', { length: 64 }).notNull(),
    publicKeySha256: varchar('public_key_sha256', { length: 64 }).notNull(),
    tokenHash: varchar('token_hash', { length: 64 }).notNull().unique(),
    issuedByAdminId: uuid('issued_by_admin_id'),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    consumedAt: timestamp('consumed_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  }
);
