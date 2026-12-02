/**
 * GymDeck Central — Internal Administrator Authentication, MFA & Session Service
 */

import * as crypto from 'crypto';
import { eq, and, isNull, gt, lt, sql } from 'drizzle-orm';
import { AppError } from '../../shared/errors';
import { getCentralConfig } from '../../shared/central-config';
import { CentralDatabase, getCentralDatabase, centralSchema } from '../../shared/central-database';
import {
  constantTimeCompare,
  generateSecureToken,
  hashPassword,
  hashToken,
  verifyPassword,
} from '../../shared/security/crypto';
import {
  buildOtpAuthUri,
  CentralMfaChallengePayload,
  CentralRoleKey,
  decryptMfaSecret,
  encryptMfaSecret,
  generateMfaRecoveryCodes,
  generateTotpSecret,
  signCentralAccessToken,
  signCentralMfaChallengeToken,
  verifyCentralJwt,
  verifyTotpCode,
} from '../../shared/central-security';
import { recordCentralAuditLog } from './centralAuditService';
import { resolveEffectiveCentralPermissions } from './centralRbac';

export interface RequestMetadata {
  requestId?: string;
  ipAddress?: string;
  userAgent?: string;
}

export interface CentralAuthSessionResult {
  mfaRequired: false;
  accessToken: string;
  refreshToken: string;
  csrfToken: string;
  sessionId: string;
  expiresInSeconds: number;
  admin: {
    id: string;
    email: string;
    fullName: string;
    roleKey: CentralRoleKey;
    mfaEnabled: boolean;
    permissions: string[];
  };
}

export interface CentralMfaChallengeResult {
  mfaRequired: true;
  mfaChallengeToken: string;
  expiresInSeconds: number;
}

async function resolveUserPermissions(
  roleKey: CentralRoleKey,
  overrides: string[] | null,
  db: CentralDatabase
): Promise<string[]> {
  const [role] = await db
    .select()
    .from(centralSchema.centralRoles)
    .where(eq(centralSchema.centralRoles.roleKey, roleKey))
    .limit(1);

  return resolveEffectiveCentralPermissions(roleKey, role?.permissions ?? null, overrides);
}

async function createSessionAndTokens(
  user: typeof centralSchema.centralAdminUsers.$inferSelect,
  mfaVerifiedAt: Date | null,
  meta: RequestMetadata,
  db: CentralDatabase
): Promise<CentralAuthSessionResult> {
  const cfg = getCentralConfig();
  const csrfToken = generateSecureToken(24);
  const rawRefreshToken = generateSecureToken(48);
  const tokenFamilyId = crypto.randomUUID();

  const refreshExpiresAt = new Date(Date.now() + cfg.refreshTokenTtlSeconds * 1000);

  const [session] = await db
    .insert(centralSchema.centralAdminSessions)
    .values({
      adminUserId: user.id,
      csrfTokenHash: hashToken(csrfToken),
      userAgent: meta.userAgent ?? null,
      ipAddress: meta.ipAddress ?? null,
      mfaVerifiedAt,
      expiresAt: refreshExpiresAt,
    })
    .returning();

  if (!session) {
    throw AppError.internal('Failed to create Central admin session');
  }

  await db.insert(centralSchema.centralAdminRefreshTokens).values({
    sessionId: session.id,
    adminUserId: user.id,
    tokenFamilyId,
    tokenHash: hashToken(rawRefreshToken),
    expiresAt: refreshExpiresAt,
  });

  await db
    .update(centralSchema.centralAdminUsers)
    .set({
      failedLoginCount: 0,
      lockedUntil: null,
      lastLoginAt: new Date(),
      lastLoginIp: meta.ipAddress ?? null,
      updatedAt: new Date(),
    })
    .where(eq(centralSchema.centralAdminUsers.id, user.id));

  const roleKey = user.roleKey as CentralRoleKey;
  const permissions = await resolveUserPermissions(roleKey, user.permissionOverrides, db);

  const accessToken = signCentralAccessToken(
    {
      adminUserId: user.id,
      email: user.email,
      roleKey,
      sessionId: session.id,
    },
    cfg.jwtSecret,
    cfg.accessTokenTtlSeconds
  );

  return {
    mfaRequired: false,
    accessToken,
    refreshToken: rawRefreshToken,
    csrfToken,
    sessionId: session.id,
    expiresInSeconds: cfg.accessTokenTtlSeconds,
    admin: {
      id: user.id,
      email: user.email,
      fullName: user.fullName,
      roleKey,
      mfaEnabled: user.mfaEnabled,
      permissions,
    },
  };
}

// Constant dummy scrypt hash used to equalize password verification timing for unknown emails
const DUMMY_PASSWORD_HASH =
  'scrypt$16384$8$1$00112233445566778899aabbccddeeff$00112233445566778899aabbccddeeff00112233445566778899aabbccddeeff00112233445566778899aabbccddeeff00112233445566778899aabbccddeeff';

async function handleFailedCredentialAttempt(
  user: typeof centralSchema.centralAdminUsers.$inferSelect,
  meta: RequestMetadata,
  reasonAction: string,
  db: CentralDatabase
): Promise<void> {
  const cfg = getCentralConfig();
  const now = new Date();
  const lockDeadline = new Date(now.getTime() + cfg.loginLockoutMinutes * 60 * 1000);

  const [updated] = await db
    .update(centralSchema.centralAdminUsers)
    .set({
      failedLoginCount: sql`${centralSchema.centralAdminUsers.failedLoginCount} + 1`,
      lockedUntil: sql`CASE WHEN ${centralSchema.centralAdminUsers.failedLoginCount} + 1 >= ${cfg.loginMaxFailures} THEN ${lockDeadline.toISOString()}::timestamptz ELSE ${centralSchema.centralAdminUsers.lockedUntil} END`,
      updatedAt: now,
    })
    .where(eq(centralSchema.centralAdminUsers.id, user.id))
    .returning({
      failedLoginCount: centralSchema.centralAdminUsers.failedLoginCount,
      lockedUntil: centralSchema.centralAdminUsers.lockedUntil,
    });

  const nextFailures = updated?.failedLoginCount ?? user.failedLoginCount + 1;
  const shouldLock = nextFailures >= cfg.loginMaxFailures;

  await recordCentralAuditLog(
    {
      actorAdminId: user.id,
      actorEmail: user.email,
      actorRoleKey: user.roleKey,
      action: shouldLock ? 'CENTRAL_ADMIN_ACCOUNT_LOCKED' : reasonAction,
      resourceType: 'central_admin_user',
      resourceId: user.id,
      outcome: 'FAILURE',
      requestId: meta.requestId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      metadata: { failedLoginCount: nextFailures, lockedUntil: updated?.lockedUntil ?? null },
    },
    db
  );
}

function assertAccountAccessible(user: typeof centralSchema.centralAdminUsers.$inferSelect): void {
  if (user.status !== 'ACTIVE') {
    throw AppError.forbidden(`Central administrator account is ${user.status.toLowerCase()}`);
  }
  if (user.lockedUntil && user.lockedUntil.getTime() > Date.now()) {
    throw AppError.forbidden('Central administrator account is temporarily locked due to failed attempts');
  }
}

export async function loginCentralAdmin(
  input: { email: string; password: string },
  meta: RequestMetadata,
  db: CentralDatabase = getCentralDatabase()
): Promise<CentralAuthSessionResult | CentralMfaChallengeResult> {
  const normalizedEmail = input.email.trim().toLowerCase();

  const [user] = await db
    .select()
    .from(centralSchema.centralAdminUsers)
    .where(eq(centralSchema.centralAdminUsers.email, normalizedEmail))
    .limit(1);

  if (!user) {
    // Perform dummy scrypt verification so unknown accounts do not short-circuit noticeably faster
    await verifyPassword(input.password, DUMMY_PASSWORD_HASH);
    await recordCentralAuditLog(
      {
        actorEmail: normalizedEmail,
        action: 'CENTRAL_LOGIN_FAILED',
        resourceType: 'central_admin_session',
        outcome: 'FAILURE',
        requestId: meta.requestId,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        metadata: { reason: 'unknown_account' },
      },
      db
    );
    throw AppError.unauthorized('Invalid Central administrator credentials');
  }

  const passwordValid = await verifyPassword(input.password, user.passwordHash);
  if (!passwordValid) {
    await handleFailedCredentialAttempt(user, meta, 'CENTRAL_LOGIN_FAILED', db);
    throw AppError.unauthorized('Invalid Central administrator credentials');
  }

  // Check status & lockout AFTER password verification and return the exact same 401 message
  // so unauthenticated callers cannot enumerate disabled or locked accounts.
  if (user.status !== 'ACTIVE' || (user.lockedUntil && user.lockedUntil.getTime() > Date.now())) {
    await recordCentralAuditLog(
      {
        actorAdminId: user.id,
        actorEmail: user.email,
        actorRoleKey: user.roleKey,
        action: 'CENTRAL_LOGIN_FAILED',
        resourceType: 'central_admin_session',
        resourceId: user.id,
        outcome: 'FAILURE',
        requestId: meta.requestId,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        metadata: {
          reason: user.status !== 'ACTIVE' ? `status_${user.status.toLowerCase()}` : 'account_locked',
        },
      },
      db
    );
    throw AppError.unauthorized('Invalid Central administrator credentials');
  }

  if (user.mfaEnabled && user.mfaSecretEncrypted) {
    const cfg = getCentralConfig();
    const jti = crypto.randomUUID();
    const now = new Date();
    const challengeExpiresAt = new Date(now.getTime() + cfg.mfaChallengeTtlSeconds * 1000);

    // Clean up expired challenges for this admin and persist single-use challenge record
    await db
      .delete(centralSchema.centralAdminMfaChallenges)
      .where(
        and(
          eq(centralSchema.centralAdminMfaChallenges.adminUserId, user.id),
          lt(centralSchema.centralAdminMfaChallenges.expiresAt, now)
        )
      );

    await db.insert(centralSchema.centralAdminMfaChallenges).values({
      jti,
      adminUserId: user.id,
      expiresAt: challengeExpiresAt,
    });

    const mfaChallengeToken = signCentralMfaChallengeToken(
      {
        adminUserId: user.id,
        email: user.email,
        jti,
      },
      cfg.jwtSecret,
      cfg.mfaChallengeTtlSeconds
    );

    await recordCentralAuditLog(
      {
        actorAdminId: user.id,
        actorEmail: user.email,
        actorRoleKey: user.roleKey,
        action: 'CENTRAL_LOGIN_MFA_CHALLENGE_ISSUED',
        resourceType: 'central_admin_session',
        resourceId: user.id,
        outcome: 'SUCCESS',
        requestId: meta.requestId,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
      },
      db
    );

    return {
      mfaRequired: true,
      mfaChallengeToken,
      expiresInSeconds: cfg.mfaChallengeTtlSeconds,
    };
  }

  const result = await createSessionAndTokens(user, null, meta, db);

  await recordCentralAuditLog(
    {
      actorAdminId: user.id,
      actorEmail: user.email,
      actorRoleKey: user.roleKey,
      action: 'CENTRAL_LOGIN_SUCCESS',
      resourceType: 'central_admin_session',
      resourceId: result.sessionId,
      outcome: 'SUCCESS',
      requestId: meta.requestId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      metadata: { mfaVerified: false },
    },
    db
  );

  return result;
}

async function consumeMfaCodeOrRecovery(
  user: typeof centralSchema.centralAdminUsers.$inferSelect,
  input: { totpCode?: string; recoveryCode?: string },
  db: CentralDatabase
): Promise<{ matchedStep?: number; method: 'TOTP' | 'RECOVERY_CODE' }> {
  const cfg = getCentralConfig();

  if (input.totpCode && user.mfaSecretEncrypted) {
    const plaintextSecret = decryptMfaSecret(user.mfaSecretEncrypted, cfg.mfaEncryptionKey);
    const check = verifyTotpCode({
      base32Secret: plaintextSecret,
      code: input.totpCode,
      lastUsedStep: user.mfaLastUsedStep,
    });
    if (check.valid) {
      if (check.matchedStep !== undefined) {
        await db
          .update(centralSchema.centralAdminUsers)
          .set({ mfaLastUsedStep: check.matchedStep, updatedAt: new Date() })
          .where(eq(centralSchema.centralAdminUsers.id, user.id));
      }
      return { matchedStep: check.matchedStep, method: 'TOTP' };
    }
  }

  if (input.recoveryCode) {
    const normalizedRecovery = input.recoveryCode.trim().toUpperCase();
    const candidateHash = hashToken(normalizedRecovery);
    const activeCodes = await db
      .select()
      .from(centralSchema.centralAdminMfaRecoveryCodes)
      .where(
        and(
          eq(centralSchema.centralAdminMfaRecoveryCodes.adminUserId, user.id),
          isNull(centralSchema.centralAdminMfaRecoveryCodes.usedAt)
        )
      );

    for (const row of activeCodes) {
      if (constantTimeCompare(candidateHash, row.codeHash)) {
        await db
          .update(centralSchema.centralAdminMfaRecoveryCodes)
          .set({ usedAt: new Date() })
          .where(eq(centralSchema.centralAdminMfaRecoveryCodes.id, row.id));
        return { method: 'RECOVERY_CODE' };
      }
    }
  }

  throw AppError.unauthorized('Invalid MFA verification code');
}

export async function verifyMfaChallengeAndIssueSession(
  input: { mfaChallengeToken: string; totpCode?: string; recoveryCode?: string },
  meta: RequestMetadata,
  db: CentralDatabase = getCentralDatabase()
): Promise<CentralAuthSessionResult> {
  const cfg = getCentralConfig();
  const payload = verifyCentralJwt<CentralMfaChallengePayload>(
    input.mfaChallengeToken,
    cfg.jwtSecret,
    'central_mfa_challenge'
  );

  const now = new Date();
  const [challenge] = await db
    .select()
    .from(centralSchema.centralAdminMfaChallenges)
    .where(
      and(
        eq(centralSchema.centralAdminMfaChallenges.jti, payload.jti),
        eq(centralSchema.centralAdminMfaChallenges.adminUserId, payload.adminUserId),
        isNull(centralSchema.centralAdminMfaChallenges.consumedAt),
        gt(centralSchema.centralAdminMfaChallenges.expiresAt, now)
      )
    )
    .limit(1);

  if (!challenge) {
    throw AppError.unauthorized('MFA challenge has expired or already been used');
  }

  const [user] = await db
    .select()
    .from(centralSchema.centralAdminUsers)
    .where(eq(centralSchema.centralAdminUsers.id, payload.adminUserId))
    .limit(1);

  if (!user || !user.mfaEnabled || !user.mfaSecretEncrypted) {
    throw AppError.unauthorized('MFA challenge is no longer valid');
  }

  if (user.status !== 'ACTIVE' || (user.lockedUntil && user.lockedUntil.getTime() > Date.now())) {
    throw AppError.unauthorized('MFA challenge is no longer valid');
  }

  let verifiedMethod: 'TOTP' | 'RECOVERY_CODE';
  try {
    const verified = await consumeMfaCodeOrRecovery(user, input, db);
    verifiedMethod = verified.method;
  } catch (err) {
    await handleFailedCredentialAttempt(user, meta, 'CENTRAL_MFA_VERIFY_FAILED', db);
    throw err;
  }

  // Atomically consume the challenge jti inside a transaction so concurrent replays cannot both succeed
  const sessionResult = await db.transaction(async (tx) => {
    const consumed = await tx
      .update(centralSchema.centralAdminMfaChallenges)
      .set({ consumedAt: new Date() })
      .where(
        and(
          eq(centralSchema.centralAdminMfaChallenges.id, challenge.id),
          isNull(centralSchema.centralAdminMfaChallenges.consumedAt),
          gt(centralSchema.centralAdminMfaChallenges.expiresAt, new Date())
        )
      )
      .returning({ id: centralSchema.centralAdminMfaChallenges.id });

    if (consumed.length === 0) {
      throw AppError.unauthorized('MFA challenge has already been consumed');
    }

    return createSessionAndTokens(user, new Date(), meta, tx as unknown as CentralDatabase);
  });

  await recordCentralAuditLog(
    {
      actorAdminId: user.id,
      actorEmail: user.email,
      actorRoleKey: user.roleKey,
      action: 'CENTRAL_MFA_VERIFY_SUCCESS',
      resourceType: 'central_admin_session',
      resourceId: sessionResult.sessionId,
      outcome: 'SUCCESS',
      requestId: meta.requestId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
      metadata: { method: verifiedMethod },
    },
    db
  );

  return sessionResult;
}

export async function refreshCentralSession(
  rawRefreshToken: string,
  meta: RequestMetadata,
  db: CentralDatabase = getCentralDatabase()
): Promise<{
  accessToken: string;
  refreshToken: string;
  expiresInSeconds: number;
}> {
  const cfg = getCentralConfig();
  const presentedHash = hashToken(rawRefreshToken);

  const [existing] = await db
    .select()
    .from(centralSchema.centralAdminRefreshTokens)
    .where(eq(centralSchema.centralAdminRefreshTokens.tokenHash, presentedHash))
    .limit(1);

  if (!existing) {
    throw AppError.unauthorized('Invalid Central refresh token');
  }

  // Reuse detection across token family -> revoke whole family & session immediately
  if (existing.usedAt || existing.revokedAt) {
    const now = new Date();
    await db
      .update(centralSchema.centralAdminRefreshTokens)
      .set({ revokedAt: now })
      .where(eq(centralSchema.centralAdminRefreshTokens.tokenFamilyId, existing.tokenFamilyId));

    await db
      .update(centralSchema.centralAdminSessions)
      .set({ revokedAt: now, revokeReason: 'REFRESH_TOKEN_REUSE' })
      .where(eq(centralSchema.centralAdminSessions.id, existing.sessionId));

    await recordCentralAuditLog(
      {
        actorAdminId: existing.adminUserId,
        action: 'CENTRAL_REFRESH_TOKEN_REUSE_DETECTED',
        resourceType: 'central_admin_session',
        resourceId: existing.sessionId,
        outcome: 'DENIED',
        requestId: meta.requestId,
        ipAddress: meta.ipAddress,
        userAgent: meta.userAgent,
        metadata: { tokenFamilyId: existing.tokenFamilyId },
      },
      db
    );

    throw AppError.unauthorized('Refresh token reuse detected; session revoked');
  }

  if (existing.expiresAt.getTime() <= Date.now()) {
    throw AppError.unauthorized('Central refresh token has expired');
  }

  const [session] = await db
    .select()
    .from(centralSchema.centralAdminSessions)
    .where(eq(centralSchema.centralAdminSessions.id, existing.sessionId))
    .limit(1);

  if (!session || session.revokedAt || session.expiresAt.getTime() <= Date.now()) {
    throw AppError.unauthorized('Central session is invalid or expired');
  }

  const [user] = await db
    .select()
    .from(centralSchema.centralAdminUsers)
    .where(eq(centralSchema.centralAdminUsers.id, existing.adminUserId))
    .limit(1);

  if (!user) {
    throw AppError.unauthorized('Central administrator not found');
  }
  assertAccountAccessible(user);

  const nextRawRefreshToken = generateSecureToken(48);
  const nextRefreshExpiresAt = new Date(Date.now() + cfg.refreshTokenTtlSeconds * 1000);
  const now = new Date();

  await db.transaction(async (tx) => {
    const [inserted] = await tx
      .insert(centralSchema.centralAdminRefreshTokens)
      .values({
        sessionId: session.id,
        adminUserId: user.id,
        tokenFamilyId: existing.tokenFamilyId,
        tokenHash: hashToken(nextRawRefreshToken),
        expiresAt: nextRefreshExpiresAt,
      })
      .returning();

    await tx
      .update(centralSchema.centralAdminRefreshTokens)
      .set({
        usedAt: now,
        replacedByTokenId: inserted?.id ?? null,
      })
      .where(eq(centralSchema.centralAdminRefreshTokens.id, existing.id));

    await tx
      .update(centralSchema.centralAdminSessions)
      .set({ lastSeenAt: now })
      .where(eq(centralSchema.centralAdminSessions.id, session.id));
  });

  const accessToken = signCentralAccessToken(
    {
      adminUserId: user.id,
      email: user.email,
      roleKey: user.roleKey as CentralRoleKey,
      sessionId: session.id,
    },
    cfg.jwtSecret,
    cfg.accessTokenTtlSeconds
  );

  return {
    accessToken,
    refreshToken: nextRawRefreshToken,
    expiresInSeconds: cfg.accessTokenTtlSeconds,
  };
}

export async function logoutCentralSession(
  input: { sessionId: string; adminUserId: string; email: string; roleKey: string },
  meta: RequestMetadata,
  db: CentralDatabase = getCentralDatabase()
): Promise<void> {
  const now = new Date();
  await db
    .update(centralSchema.centralAdminSessions)
    .set({ revokedAt: now, revokeReason: 'USER_LOGOUT' })
    .where(eq(centralSchema.centralAdminSessions.id, input.sessionId));

  await db
    .update(centralSchema.centralAdminRefreshTokens)
    .set({ revokedAt: now })
    .where(eq(centralSchema.centralAdminRefreshTokens.sessionId, input.sessionId));

  await recordCentralAuditLog(
    {
      actorAdminId: input.adminUserId,
      actorEmail: input.email,
      actorRoleKey: input.roleKey,
      action: 'CENTRAL_LOGOUT',
      resourceType: 'central_admin_session',
      resourceId: input.sessionId,
      outcome: 'SUCCESS',
      requestId: meta.requestId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    },
    db
  );
}

export async function initiateCentralMfaSetup(
  adminUserId: string,
  meta: RequestMetadata,
  db: CentralDatabase = getCentralDatabase()
): Promise<{
  otpAuthUri: string;
  manualEntrySecret: string;
  issuer: string;
}> {
  const cfg = getCentralConfig();
  const [user] = await db
    .select()
    .from(centralSchema.centralAdminUsers)
    .where(eq(centralSchema.centralAdminUsers.id, adminUserId))
    .limit(1);

  if (!user) {
    throw AppError.notFound('Central administrator not found');
  }

  const secret = generateTotpSecret(20);
  const encryptedPending = encryptMfaSecret(secret, cfg.mfaEncryptionKey);

  await db
    .update(centralSchema.centralAdminUsers)
    .set({
      mfaPendingSecretEncrypted: encryptedPending,
      updatedAt: new Date(),
    })
    .where(eq(centralSchema.centralAdminUsers.id, user.id));

  await recordCentralAuditLog(
    {
      actorAdminId: user.id,
      actorEmail: user.email,
      actorRoleKey: user.roleKey,
      action: 'CENTRAL_MFA_SETUP_INITIATED',
      resourceType: 'central_admin_user',
      resourceId: user.id,
      outcome: 'SUCCESS',
      requestId: meta.requestId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    },
    db
  );

  return {
    otpAuthUri: buildOtpAuthUri({ secret, accountEmail: user.email, issuer: 'GymDeck Central' }),
    manualEntrySecret: secret,
    issuer: 'GymDeck Central',
  };
}

export async function enableCentralMfa(
  input: { adminUserId: string; totpCode: string; sessionId?: string },
  meta: RequestMetadata,
  db: CentralDatabase = getCentralDatabase()
): Promise<{ mfaEnabled: true; recoveryCodes: string[] }> {
  const cfg = getCentralConfig();
  const [user] = await db
    .select()
    .from(centralSchema.centralAdminUsers)
    .where(eq(centralSchema.centralAdminUsers.id, input.adminUserId))
    .limit(1);

  if (!user || !user.mfaPendingSecretEncrypted) {
    throw AppError.validation('No pending MFA setup found. Initiate /mfa/setup first.');
  }

  const secret = decryptMfaSecret(user.mfaPendingSecretEncrypted, cfg.mfaEncryptionKey);
  const check = verifyTotpCode({ base32Secret: secret, code: input.totpCode });
  if (!check.valid) {
    throw AppError.unauthorized('Invalid TOTP verification code');
  }

  const { plaintextCodes, codeHashes } = generateMfaRecoveryCodes(8);
  const now = new Date();

  await db.transaction(async (tx) => {
    await tx
      .update(centralSchema.centralAdminUsers)
      .set({
        mfaEnabled: true,
        mfaSecretEncrypted: user.mfaPendingSecretEncrypted,
        mfaPendingSecretEncrypted: null,
        mfaLastUsedStep: check.matchedStep ?? null,
        mfaEnforcedAt: now,
        updatedAt: now,
      })
      .where(eq(centralSchema.centralAdminUsers.id, user.id));

    await tx
      .delete(centralSchema.centralAdminMfaRecoveryCodes)
      .where(eq(centralSchema.centralAdminMfaRecoveryCodes.adminUserId, user.id));

    await tx.insert(centralSchema.centralAdminMfaRecoveryCodes).values(
      codeHashes.map((codeHash) => ({
        adminUserId: user.id,
        codeHash,
      }))
    );

    if (input.sessionId) {
      await tx
        .update(centralSchema.centralAdminSessions)
        .set({ mfaVerifiedAt: now })
        .where(
          and(
            eq(centralSchema.centralAdminSessions.id, input.sessionId),
            eq(centralSchema.centralAdminSessions.adminUserId, user.id)
          )
        );
    }
  });

  await recordCentralAuditLog(
    {
      actorAdminId: user.id,
      actorEmail: user.email,
      actorRoleKey: user.roleKey,
      action: 'CENTRAL_MFA_ENABLED',
      resourceType: 'central_admin_user',
      resourceId: user.id,
      outcome: 'SUCCESS',
      requestId: meta.requestId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    },
    db
  );

  return {
    mfaEnabled: true,
    recoveryCodes: plaintextCodes,
  };
}

export async function disableCentralMfa(
  input: {
    adminUserId: string;
    currentPassword: string;
    totpCode?: string;
    recoveryCode?: string;
  },
  meta: RequestMetadata,
  db: CentralDatabase = getCentralDatabase()
): Promise<{ mfaEnabled: false }> {
  const [user] = await db
    .select()
    .from(centralSchema.centralAdminUsers)
    .where(eq(centralSchema.centralAdminUsers.id, input.adminUserId))
    .limit(1);

  if (!user) {
    throw AppError.notFound('Central administrator not found');
  }
  if (!user.mfaEnabled || !user.mfaSecretEncrypted) {
    throw AppError.validation('MFA is not currently enabled on this account');
  }

  const passwordOk = await verifyPassword(input.currentPassword, user.passwordHash);
  if (!passwordOk) {
    throw AppError.unauthorized('Current password verification failed');
  }

  await consumeMfaCodeOrRecovery(
    user,
    { totpCode: input.totpCode, recoveryCode: input.recoveryCode },
    db
  );

  await db.transaction(async (tx) => {
    await tx
      .update(centralSchema.centralAdminUsers)
      .set({
        mfaEnabled: false,
        mfaSecretEncrypted: null,
        mfaPendingSecretEncrypted: null,
        mfaLastUsedStep: null,
        updatedAt: new Date(),
      })
      .where(eq(centralSchema.centralAdminUsers.id, user.id));

    await tx
      .delete(centralSchema.centralAdminMfaRecoveryCodes)
      .where(eq(centralSchema.centralAdminMfaRecoveryCodes.adminUserId, user.id));

    await tx
      .update(centralSchema.centralAdminSessions)
      .set({ mfaVerifiedAt: null })
      .where(eq(centralSchema.centralAdminSessions.adminUserId, user.id));
  });

  await recordCentralAuditLog(
    {
      actorAdminId: user.id,
      actorEmail: user.email,
      actorRoleKey: user.roleKey,
      action: 'CENTRAL_MFA_DISABLED',
      resourceType: 'central_admin_user',
      resourceId: user.id,
      outcome: 'SUCCESS',
      requestId: meta.requestId,
      ipAddress: meta.ipAddress,
      userAgent: meta.userAgent,
    },
    db
  );

  return { mfaEnabled: false };
}

export async function createCentralAdminAccount(
  input: {
    email: string;
    fullName: string;
    password: string;
    roleKey: CentralRoleKey;
    department?: string;
    permissionOverrides?: string[];
    createdByAdminId?: string | null;
  },
  db: CentralDatabase = getCentralDatabase()
) {
  const normalizedEmail = input.email.trim().toLowerCase();
  const passwordHash = await hashPassword(input.password);

  const [created] = await db
    .insert(centralSchema.centralAdminUsers)
    .values({
      email: normalizedEmail,
      fullName: input.fullName.trim(),
      passwordHash,
      roleKey: input.roleKey,
      department: input.department ?? null,
      permissionOverrides: input.permissionOverrides ?? [],
      createdByAdminId: input.createdByAdminId ?? null,
    })
    .returning();

  if (!created) {
    throw AppError.internal('Failed to create Central admin user');
  }

  return {
    id: created.id,
    email: created.email,
    fullName: created.fullName,
    roleKey: created.roleKey as CentralRoleKey,
    status: created.status,
    department: created.department,
    mfaEnabled: created.mfaEnabled,
    createdAt: created.createdAt,
  };
}
