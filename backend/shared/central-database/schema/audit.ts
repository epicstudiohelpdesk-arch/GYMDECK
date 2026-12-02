/**
 * GymDeck Central — Immutable Audit Logs & Internal Platform Configuration Schema
 */

import { pgTable, uuid, varchar, text, timestamp, jsonb, index, uniqueIndex } from 'drizzle-orm/pg-core';
import { centralAdminUsers } from './auth';

export const centralAuditLogs = pgTable(
  'central_audit_logs',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    actorAdminId: uuid('actor_admin_id').references(() => centralAdminUsers.id, {
      onDelete: 'set null',
    }),
    actorEmail: varchar('actor_email', { length: 255 }),
    actorRoleKey: varchar('actor_role_key', { length: 50 }),
    action: varchar('action', { length: 120 }).notNull(),
    resourceType: varchar('resource_type', { length: 80 }).notNull(),
    resourceId: varchar('resource_id', { length: 128 }),
    outcome: varchar('outcome', { length: 20 }).notNull().default('SUCCESS'), // SUCCESS | DENIED | FAILURE
    requestId: varchar('request_id', { length: 64 }),
    ipAddress: varchar('ip_address', { length: 64 }),
    userAgent: text('user_agent'),
    metadata: jsonb('metadata').$type<Record<string, unknown>>().notNull().default({}),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    actorIdx: index('central_audit_logs_actor_idx').on(table.actorAdminId),
    actionIdx: index('central_audit_logs_action_idx').on(table.action),
    createdIdx: index('central_audit_logs_created_idx').on(table.createdAt),
  })
);

export const centralPlatformConfigs = pgTable(
  'central_platform_configs',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    configKey: varchar('config_key', { length: 100 }).notNull(),
    configValue: jsonb('config_value').$type<Record<string, unknown>>().notNull(),
    description: text('description').notNull(),
    updatedByAdminId: uuid('updated_by_admin_id').references(() => centralAdminUsers.id, {
      onDelete: 'set null',
    }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    keyIdx: uniqueIndex('central_platform_configs_key_uidx').on(table.configKey),
  })
);
