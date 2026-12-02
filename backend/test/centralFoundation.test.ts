/**
 * GymDeck Central — Foundation Unit & Security Invariant Verification Suite
 */

import * as assert from 'assert';
import * as fs from 'fs';
import * as path from 'path';
import { signJwt } from '../shared/security/crypto';
import {
  resetCentralConfigCache,
  validateCentralEnvironmentConfig,
} from '../shared/central-config';
import { resolveCentralSslConfig } from '../shared/central-database';
import { assertNoCliPasswordArg } from '../services/central/centralBootstrapAdmin';
import {
  buildOtpAuthUri,
  CentralAccessTokenPayload,
  CentralMfaChallengePayload,
  decryptMfaSecret,
  encryptMfaSecret,
  generateMfaRecoveryCodes,
  generateTotpCode,
  generateTotpSecret,
  signCentralAccessToken,
  signCentralMfaChallengeToken,
  verifyCentralJwt,
  verifyTotpCode,
} from '../shared/central-security';
import {
  hasCentralPermission,
  resolveEffectiveCentralPermissions,
} from '../services/central/centralRbac';
import {
  compareSemver,
  signPromoManifestPayload,
  verifyPromoManifestSignature,
} from '../services/central/centralPromoService';
import {
  DEVICE_ACTIVE_WINDOW_MS,
  deriveDeviceStatus,
  safeIsoTimestamp,
  sanitizeNonSensitiveMetadata,
} from '../services/central/centralInstallationsService';

function run(): void {
  console.log('🧪 Running GymDeck Central Foundation Unit Tests...');

  // 1. Config isolation invariants
  resetCentralConfigCache();
  assert.throws(
    () =>
      validateCentralEnvironmentConfig({
        NODE_ENV: 'production',
        DATABASE_URL: 'postgresql://tenant:pw@localhost:5432/gymdeck',
      }),
    /Missing required GymDeck Central secrets\/config in production/
  );

  assert.throws(
    () =>
      validateCentralEnvironmentConfig({
        NODE_ENV: 'development',
        DATABASE_URL: 'postgresql://user:pass@localhost:5432/gymdeck',
        CENTRAL_DATABASE_URL: 'postgresql://user:pass@localhost:5432/gymdeck',
      }),
    /Database isolation violation/
  );

  // C1-09: localhost vs 127.0.0.1 alias normalization + dev credential separation
  assert.throws(
    () =>
      validateCentralEnvironmentConfig({
        NODE_ENV: 'development',
        DATABASE_URL: 'postgresql://tenant_u:pass@127.0.0.1:5432/gymdeck',
        CENTRAL_DATABASE_URL: 'postgresql://central_u:pass@localhost:5432/gymdeck',
      }),
    /Database isolation violation/
  );

  assert.throws(
    () =>
      validateCentralEnvironmentConfig({
        NODE_ENV: 'development',
        DATABASE_URL: 'postgresql://shared_user:pass@localhost:5432/gymdeck_tenant',
        CENTRAL_DATABASE_URL: 'postgresql://shared_user:pass@localhost:5432/gymdeck_central',
      }),
    /Credential isolation violation/
  );

  // C1-01: Wildcard CORS rejected
  assert.throws(
    () =>
      validateCentralEnvironmentConfig({
        NODE_ENV: 'development',
        CENTRAL_CORS_ORIGINS: '*',
      }),
    /CORS isolation violation/
  );

  // C1-08: Plaintext password CLI arg rejected
  assert.throws(
    () => assertNoCliPasswordArg(['node', 'script.ts', '--password', 'secret123456']),
    /prohibited/i
  );
  assert.throws(
    () => assertNoCliPasswordArg(['node', 'script.ts', '--password=secret123456']),
    /prohibited/i
  );

  assert.throws(
    () =>
      validateCentralEnvironmentConfig({
        NODE_ENV: 'development',
        JWT_SECRET: 'shared-secret-value-at-least-32-chars-long',
        CENTRAL_JWT_SECRET: 'shared-secret-value-at-least-32-chars-long',
      }),
    /Secret isolation violation/
  );

  // C1-03: Production TLS must fail closed on missing/disable/require
  const baseProdEnv = {
    NODE_ENV: 'production',
    DATABASE_URL: 'postgresql://gymdeck_tenant:tpass@db:5432/gymdeck_prod',
    JWT_SECRET: 'tenant-prod-secret-key-must-differ-from-central-32c',
    CENTRAL_DATABASE_URL: 'postgresql://gymdeck_central_user:cpass@db:5432/gymdeck_central',
    CENTRAL_JWT_SECRET: 'central-prod-jwt-secret-key-distinct-and-long-32c',
    CENTRAL_MFA_ENCRYPTION_KEY: 'abcdef0123456789abcdef0123456789abcdef0123456789abcdef0123456789',
    CENTRAL_PROMO_SIGNING_SECRET: 'central-prod-promo-hmac-signing-secret-distinct-32c',
  };

  assert.throws(
    () => validateCentralEnvironmentConfig(baseProdEnv),
    /CENTRAL_DATABASE_SSL_MODE=verify-full/
  );
  assert.throws(
    () =>
      validateCentralEnvironmentConfig({
        ...baseProdEnv,
        CENTRAL_DATABASE_SSL_MODE: 'disable',
      }),
    /CENTRAL_DATABASE_SSL_MODE=verify-full/
  );
  assert.throws(
    () =>
      validateCentralEnvironmentConfig({
        ...baseProdEnv,
        CENTRAL_DATABASE_SSL_MODE: 'require',
      }),
    /CENTRAL_DATABASE_SSL_MODE=verify-full/
  );

  const validProdCfg = validateCentralEnvironmentConfig({
    ...baseProdEnv,
    CENTRAL_DATABASE_SSL_MODE: 'verify-full',
  });
  assert.strictEqual(validProdCfg.cookieSecure, true);
  assert.strictEqual(validProdCfg.nodeEnv, 'production');
  const sslVerifyFull = resolveCentralSslConfig(validProdCfg) as { rejectUnauthorized: boolean };
  assert.strictEqual(sslVerifyFull.rejectUnauthorized, true);

  const validProdVerifyCa = validateCentralEnvironmentConfig({
    ...baseProdEnv,
    CENTRAL_DATABASE_SSL_MODE: 'verify-ca',
  });
  const sslVerifyCa = resolveCentralSslConfig(validProdVerifyCa) as {
    rejectUnauthorized: boolean;
    checkServerIdentity?: unknown;
  };
  assert.strictEqual(sslVerifyCa.rejectUnauthorized, true);
  assert.strictEqual(typeof sslVerifyCa.checkServerIdentity, 'function');

  assert.throws(
    () =>
      resolveCentralSslConfig({
        ...validProdCfg,
        databaseSslMode: 'require',
      }),
    /require verified TLS/
  );

  // 2. Central JWT isolation (rejects tenant JWTs and wrong-purpose tokens)
  const centralSecret = 'central-test-jwt-secret-must-be-at-least-32-chars';
  const tenantSecret = 'tenant-test-jwt-secret-must-be-at-least-32-chars';

  const centralAccess = signCentralAccessToken(
    {
      adminUserId: '11111111-1111-4111-8111-111111111111',
      email: 'ops@gymdeck.in',
      roleKey: 'SUPER_ADMIN',
      sessionId: '22222222-2222-4222-8222-222222222222',
    },
    centralSecret,
    900
  );
  const decodedAccess = verifyCentralJwt<CentralAccessTokenPayload>(
    centralAccess,
    centralSecret,
    'central_access'
  );
  assert.strictEqual(decodedAccess.roleKey, 'SUPER_ADMIN');

  // Challenge token must NOT verify as access token
  const challengeToken = signCentralMfaChallengeToken(
    {
      adminUserId: '11111111-1111-4111-8111-111111111111',
      email: 'ops@gymdeck.in',
    },
    centralSecret,
    300
  );
  assert.throws(
    () => verifyCentralJwt<CentralAccessTokenPayload>(challengeToken, centralSecret, 'central_access'),
    /Invalid Central token purpose/
  );
  const decodedChallenge = verifyCentralJwt<CentralMfaChallengePayload>(
    challengeToken,
    centralSecret,
    'central_mfa_challenge'
  );
  assert.strictEqual(decodedChallenge.purpose, 'central_mfa_challenge');

  // Tenant JWT signed even with same secret OR different secret is rejected
  const tenantToken = signJwt(
    {
      sub: 'owner-1',
      gymId: 'gym-1',
      email: 'owner@gym.com',
      role: 'OWNER',
      jti: 'jti-1',
    },
    tenantSecret,
    900
  );
  assert.throws(() => verifyCentralJwt(tenantToken, centralSecret, 'central_access'));

  const tenantTokenSameSecret = signJwt(
    {
      sub: 'owner-1',
      gymId: 'gym-1',
      email: 'owner@gym.com',
      role: 'OWNER',
      jti: 'jti-1',
    },
    centralSecret,
    900
  );
  assert.throws(
    () => verifyCentralJwt(tenantTokenSameSecret, centralSecret, 'central_access'),
    /Token does not belong to GymDeck Central/
  );

  // 3. RFC 6238 TOTP & AES-256-GCM Secret Encryption & Replay Prevention
  const totpSecret = generateTotpSecret(20);
  const otpUri = buildOtpAuthUri({ secret: totpSecret, accountEmail: 'sec@gymdeck.in' });
  assert.ok(otpUri.startsWith('otpauth://totp/GymDeck%20Central:'));

  const aesKey = '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
  const encrypted = encryptMfaSecret(totpSecret, aesKey);
  assert.ok(encrypted.startsWith('v1:'));
  assert.strictEqual(decryptMfaSecret(encrypted, aesKey), totpSecret);

  const nowMs = 1_735_000_000_000;
  const code = generateTotpCode(totpSecret, nowMs);
  assert.match(code, /^\d{6}$/);

  const firstVerify = verifyTotpCode({ base32Secret: totpSecret, code, timestampMs: nowMs });
  assert.strictEqual(firstVerify.valid, true);
  assert.ok(typeof firstVerify.matchedStep === 'number');

  // Replaying same TOTP step must fail when lastUsedStep equals matchedStep
  const replayVerify = verifyTotpCode({
    base32Secret: totpSecret,
    code,
    timestampMs: nowMs,
    lastUsedStep: firstVerify.matchedStep,
  });
  assert.strictEqual(replayVerify.valid, false);

  const recovery = generateMfaRecoveryCodes(8);
  assert.strictEqual(recovery.plaintextCodes.length, 8);
  assert.strictEqual(recovery.codeHashes.length, 8);
  assert.match(recovery.plaintextCodes[0]!, /^[A-F0-9]{5}-[A-F0-9]{5}$/);

  // 4. Server-side RBAC resolution
  const marketingPerms = resolveEffectiveCentralPermissions('MARKETING_ADMIN');
  assert.strictEqual(hasCentralPermission(marketingPerms, 'central.ads.publish'), true);
  assert.strictEqual(hasCentralPermission(marketingPerms, 'central.admin.users.manage'), false);

  const analystWithOverride = resolveEffectiveCentralPermissions('ANALYST', null, [
    'central.audit.read',
  ]);
  assert.strictEqual(hasCentralPermission(analystWithOverride, 'central.audit.read'), true);
  assert.strictEqual(hasCentralPermission(analystWithOverride, 'central.releases.manage'), false);

  // 5. Promotional Manifest HMAC Signing & Semver comparator
  assert.strictEqual(compareSemver('1.2.0', '1.10.0'), -1);
  assert.strictEqual(compareSemver('v2.0.0', '2.0.0'), 0);
  assert.strictEqual(compareSemver('2.1.0', '2.0.9'), 1);

  const promoPayload = {
    protocolVersion: 'v1' as const,
    applicationKey: 'OWNER_MOBILE' as const,
    platform: 'ANDROID' as const,
    appVersion: '0.1.0',
    issuedAt: new Date(nowMs).toISOString(),
    validUntil: new Date(nowMs + 300_000).toISOString(),
    manifestVersion: 'abc123',
    placements: [],
  };
  const promoSecret = 'promo-signing-secret-for-unit-test-only-32chars';
  const signature = signPromoManifestPayload(promoPayload, promoSecret);
  assert.strictEqual(
    verifyPromoManifestSignature({ ...promoPayload, signature }, promoSecret),
    true
  );
  assert.strictEqual(
    verifyPromoManifestSignature(
      { ...promoPayload, appVersion: '9.9.9', signature },
      promoSecret
    ),
    false
  );

  // 6. SQL Migration structural & immutability assertions
  const sqlPath = path.join(
    __dirname,
    '../shared/central-database/migrations/0000_central_foundation.sql'
  );
  const sqlContent = fs.readFileSync(sqlPath, 'utf8');
  assert.ok(sqlContent.includes('CREATE TRIGGER trg_prevent_central_audit_update'));
  assert.ok(sqlContent.includes("'MICROSOFT_STORE'"));
  assert.ok(sqlContent.includes("'GOOGLE_PLAY'"));
  assert.ok(sqlContent.includes("'IN_DEVELOPMENT'"));

  // 7. Phase D3.1 Device Status Semantics & Metadata Sanitization
  const baseNow = 1_750_000_000_000;
  assert.strictEqual(deriveDeviceStatus([], baseNow), 'UNLINKED');
  assert.strictEqual(
    deriveDeviceStatus([{ status: 'ACTIVE', lastHeartbeatAt: new Date(baseNow - 60_000) }], baseNow),
    'ACTIVE'
  );
  assert.strictEqual(
    deriveDeviceStatus(
      [{ status: 'ACTIVE', lastHeartbeatAt: new Date(baseNow - DEVICE_ACTIVE_WINDOW_MS - 1000) }],
      baseNow
    ),
    'INACTIVE'
  );
  assert.strictEqual(
    deriveDeviceStatus([{ status: 'ACTIVE', lastHeartbeatAt: null }], baseNow),
    'INACTIVE'
  );
  assert.strictEqual(
    deriveDeviceStatus(
      [
        { status: 'ACTIVE', lastHeartbeatAt: new Date(baseNow - DEVICE_ACTIVE_WINDOW_MS - 1000) },
        { status: 'ACTIVE', lastHeartbeatAt: new Date(baseNow - 10_000) },
      ],
      baseNow
    ),
    'ACTIVE'
  );

  // Invalid timestamp handled safely
  assert.strictEqual(safeIsoTimestamp(new Date('invalid-date')), null);
  assert.strictEqual(safeIsoTimestamp(null), null);

  // Metadata allowlist + recursive array/object sanitization + depth cap
  const sanitized = sanitizeNonSensitiveMetadata({
    buildChannel: 'internal',
    unknownArbitraryField: 'should-be-dropped',
    email: 'owner@gym.in',
    tags: [
      'ok',
      { email: 'nested@gym.in', label: 'safe' },
      { deeper: { deep2: { tooDeep: 'x' } } },
    ],
  });
  assert.strictEqual(sanitized.buildChannel, 'internal');
  assert.strictEqual('unknownArbitraryField' in sanitized, false);
  assert.strictEqual('email' in sanitized, false);
  assert.strictEqual((sanitized.tags as any[])[1].email, '[REDACTED]');
  assert.strictEqual((sanitized.tags as any[])[1].label, 'safe');
  assert.strictEqual((sanitized.tags as any[])[2].deeper, '[TRUNCATED_DEPTH]');
  assert.deepStrictEqual(sanitizeNonSensitiveMetadata(null), {});
  assert.deepStrictEqual(sanitizeNonSensitiveMetadata(['array-root']), {});

  console.log('✅ All GymDeck Central Foundation Unit Tests passed!');
}

run();
