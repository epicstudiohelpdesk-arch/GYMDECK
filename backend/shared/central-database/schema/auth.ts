/**
 * GymDeck Central — Internal Authentication, RBAC & MFA Schema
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

export const centralRoles = pgTable(
  'central_roles',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    roleKey: varchar('role_key', { length: 50 }).notNull(),
    displayName: varchar('display_name', { length: 100 }).notNull(),
    description: text('description').notNull(),
    permissions: jsonb('permissions').$type<string[]>().notNull().default([]),
    isSystemRole: boolean('is_system_role').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    roleKeyIdx: uniqueIndex('central_roles_role_key_uidx').on(table.roleKey),
  })
);

export const centralAdminUsers = pgTable(
  'central_admin_users',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    email: varchar('email', { length: 255 }).notNull(),
    fullName: varchar('full_name', { length: 150 }).notNull(),
    passwordHash: text('password_hash').notNull(),
    roleKey: varchar('role_key', { length: 50 }).notNull(),
    permissionOverrides: jsonb('permission_overrides').$type<string[]>().notNull().default([]),
    status: varchar('status', { length: 30 }).notNull().default('ACTIVE'), // ACTIVE | SUSPENDED | LOCKED
    department: varchar('department', { length: 100 }),
    mfaEnabled: boolean('mfa_enabled').notNull().default(false),
    mfaSecretEncrypted: text('mfa_secret_encrypted'),
    mfaPendingSecretEncrypted: text('mfa_pending_secret_encrypted'),
    mfaLastUsedStep: integer('mfa_last_used_step'),
    mfaEnforcedAt: timestamp('mfa_enforced_at', { withTimezone: true }),
    failedLoginCount: integer('failed_login_count').notNull().default(0),
    lockedUntil: timestamp('locked_until', { withTimezone: true }),
    lastLoginAt: timestamp('last_login_at', { withTimezone: true }),
    lastLoginIp: varchar('last_login_ip', { length: 64 }),
    createdByAdminId: uuid('created_by_admin_id'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    emailIdx: uniqueIndex('central_admin_users_email_uidx').on(table.email),
    roleIdx: index('central_admin_users_role_idx').on(table.roleKey),
    statusIdx: index('central_admin_users_status_idx').on(table.status),
  })
);

export const centralAdminSessions = pgTable(
  'central_admin_sessions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    adminUserId: uuid('admin_user_id')
      .notNull()
      .references(() => centralAdminUsers.id, { onDelete: 'cascade' }),
    csrfTokenHash: text('csrf_token_hash').notNull(),
    userAgent: text('user_agent'),
    ipAddress: varchar('ip_address', { length: 64 }),
    mfaVerifiedAt: timestamp('mfa_verified_at', { withTimezone: true }),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    lastSeenAt: timestamp('last_seen_at', { withTimezone: true }).defaultNow().notNull(),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
    revokeReason: varchar('revoke_reason', { length: 100 }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    userIdx: index('central_admin_sessions_user_idx').on(table.adminUserId),
    expiresIdx: index('central_admin_sessions_expires_idx').on(table.expiresAt),
  })
);

export const centralAdminRefreshTokens = pgTable(
  'central_admin_refresh_tokens',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    sessionId: uuid('session_id')
      .notNull()
      .references(() => centralAdminSessions.id, { onDelete: 'cascade' }),
    adminUserId: uuid('admin_user_id')
      .notNull()
      .references(() => centralAdminUsers.id, { onDelete: 'cascade' }),
    tokenFamilyId: uuid('token_family_id').notNull(),
    tokenHash: text('token_hash').notNull(),
    replacedByTokenId: uuid('replaced_by_token_id'),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    usedAt: timestamp('used_at', { withTimezone: true }),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    tokenHashIdx: uniqueIndex('central_admin_refresh_tokens_hash_uidx').on(table.tokenHash),
    familyIdx: index('central_admin_refresh_tokens_family_idx').on(table.tokenFamilyId),
    sessionIdx: index('central_admin_refresh_tokens_session_idx').on(table.sessionId),
  })
);

export const centralAdminMfaRecoveryCodes = pgTable(
  'central_admin_mfa_recovery_codes',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    adminUserId: uuid('admin_user_id')
      .notNull()
      .references(() => centralAdminUsers.id, { onDelete: 'cascade' }),
    codeHash: text('code_hash').notNull(),
    usedAt: timestamp('used_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    userIdx: index('central_admin_mfa_recovery_user_idx').on(table.adminUserId),
  })
);

export const centralAdminMfaChallenges = pgTable(
  'central_admin_mfa_challenges',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    jti: varchar('jti', { length: 64 }).notNull(),
    adminUserId: uuid('admin_user_id')
      .notNull()
      .references(() => centralAdminUsers.id, { onDelete: 'cascade' }),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    consumedAt: timestamp('consumed_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    jtiIdx: uniqueIndex('central_admin_mfa_challenges_jti_uidx').on(table.jti),
    userIdx: index('central_admin_mfa_challenges_user_idx').on(table.adminUserId),
    expiresIdx: index('central_admin_mfa_challenges_expires_idx').on(table.expiresAt),
  })
);
