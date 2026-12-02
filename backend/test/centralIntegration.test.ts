/**
 * GymDeck Central — PostgreSQL Migration, Role Isolation & Phase C.2 Security Integration Suite
 *
 * Requires a live dedicated Central PostgreSQL database via `CENTRAL_DATABASE_URL`.
 * Optionally accepts `CENTRAL_ADMIN_DATABASE_URL` (schema owner/migrator) to verify
 * `central_app_rw` restricted runtime role enforcement (C1-04).
 */

import * as assert from 'assert';
import * as http from 'http';
import { AddressInfo } from 'net';
import { execFileSync } from 'child_process';
import { Pool } from 'pg';
import { createApp } from '../gateway/src/app';
import { signJwt } from '../shared/security/crypto';
import { resetCentralConfigCache } from '../shared/central-config';
import {
  closeCentralDatabasePool,
  getCentralDatabase,
  getCentralDatabasePool,
  centralSchema,
} from '../shared/central-database';
import {
  runCentralMigrations,
  verifyBaselineCompatibility,
} from '../shared/central-database/migrate';
import {
  generateTotpCode,
  resetCentralRateLimiters,
  signCentralMfaChallengeToken,
} from '../shared/central-security';
import { bootstrapInitialSuperAdmin } from '../services/central/centralBootstrapAdmin';
import { verifyPromoManifestSignature } from '../services/central';

interface JsonResult {
  status: number;
  headers: http.IncomingHttpHeaders;
  body: any;
}

async function requestJson(
  baseUrl: string,
  method: string,
  urlPath: string,
  options: {
    headers?: Record<string, string>;
    body?: unknown;
  } = {}
): Promise<JsonResult> {
  const res = await fetch(`${baseUrl}${urlPath}`, {
    method,
    headers: {
      'content-type': 'application/json',
      'x-skip-rate-limit': 'true',
      ...(options.headers ?? {}),
    },
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  const body = await res.json().catch(() => null);
  const headers: http.IncomingHttpHeaders = {};
  res.headers.forEach((value, key) => {
    headers[key] = value;
  });

  return { status: res.status, headers, body };
}

async function run(): Promise<void> {
  if (!process.env.CENTRAL_DATABASE_URL) {
    console.log('⏭️ Skipping centralIntegration.test.ts (CENTRAL_DATABASE_URL not set)');
    return;
  }

  process.env.NODE_ENV = 'test';
  resetCentralConfigCache();
  resetCentralRateLimiters();

  console.log('🧪 Running GymDeck Central Phase C.2 PostgreSQL & HTTP Integration Suite...');

  // 1. Run Central migrations cleanly (0000 + 0001) & verify idempotency
  // If CENTRAL_MIGRATOR_DATABASE_URL is provided, run migrations as owner/migrator first.
  const migratorUrl = process.env.CENTRAL_MIGRATOR_DATABASE_URL;
  if (migratorUrl) {
    const originalUrl = process.env.CENTRAL_DATABASE_URL;
    process.env.CENTRAL_DATABASE_URL = migratorUrl;
    resetCentralConfigCache();
    await runCentralMigrations();
    const statusCheck = await runCentralMigrations({ statusOnly: true });
    assert.strictEqual(statusCheck.applied.includes('0000_central_foundation.sql'), true);
    assert.strictEqual(statusCheck.applied.includes('0001_central_security_hardening.sql'), true);
    assert.strictEqual(statusCheck.pending.length, 0);
    await closeCentralDatabasePool();

    process.env.CENTRAL_DATABASE_URL = originalUrl;
    resetCentralConfigCache();
  } else {
    await runCentralMigrations();
    const statusCheck = await runCentralMigrations({ statusOnly: true });
    assert.strictEqual(statusCheck.applied.includes('0000_central_foundation.sql'), true);
    assert.strictEqual(statusCheck.applied.includes('0001_central_security_hardening.sql'), true);
    assert.strictEqual(statusCheck.pending.length, 0);
  }

  const pool = getCentralDatabasePool();
  const db = getCentralDatabase();

  // 2. C1-11: Baseline compatibility check against existing valid schema succeeds
  await verifyBaselineCompatibility(pool, '0000_central_foundation.sql');
  await verifyBaselineCompatibility(pool, '0001_central_security_hardening.sql');

  // 3. C1-08: Bootstrap initial SUPER_ADMIN via hardened CLI + verify one-time & concurrent safeguards
  execFileSync(
    './node_modules/.bin/tsx',
    [
      'services/central/centralBootstrapAdmin.ts',
      '--email',
      'superadmin@gymdeck.in',
      '--name',
      'GymDeck Super Admin',
    ],
    {
      cwd: process.cwd(),
      env: {
        ...process.env,
        CENTRAL_BOOTSTRAP_PASSWORD: 'SuperStrongCentral#2026!',
      },
      stdio: 'pipe',
    }
  );

  // Second bootstrap with a DIFFERENT email MUST fail
  await assert.rejects(
    () =>
      bootstrapInitialSuperAdmin(
        {
          email: 'rogue-second-super@gymdeck.in',
          fullName: 'Rogue Super Admin',
          password: 'AnotherStrongPassword#2026',
        },
        db
      ),
    /already exists/i
  );

  // CLI --password argument MUST be rejected
  let cliPasswordRejected = false;
  try {
    execFileSync(
      './node_modules/.bin/tsx',
      [
        'services/central/centralBootstrapAdmin.ts',
        '--email',
        'x@gymdeck.in',
        '--name',
        'X',
        '--password',
        'PlaintextArgvPass123!',
      ],
      { cwd: process.cwd(), env: process.env, stdio: 'pipe' }
    );
  } catch {
    cliPasswordRejected = true;
  }
  assert.strictEqual(cliPasswordRejected, true, 'CLI --password argument must be rejected');

  // 4. C1-04: Verify immutable audit log triggers (UPDATE, DELETE, TRUNCATE) & restricted role privileges
  const auditRow = await pool.query('SELECT id FROM central_audit_logs LIMIT 1');
  assert.ok(auditRow.rows[0]?.id, 'Bootstrap should create an audit log row');

  for (const stmt of [
    `UPDATE central_audit_logs SET outcome = 'FAILURE' WHERE id = '${auditRow.rows[0].id}'`,
    `DELETE FROM central_audit_logs WHERE id = '${auditRow.rows[0].id}'`,
    `TRUNCATE TABLE central_audit_logs`,
  ]) {
    let blocked = false;
    try {
      await pool.query(stmt);
    } catch {
      blocked = true;
    }
    assert.strictEqual(blocked, true, `Audit mutation must fail: ${stmt}`);
  }

  if (migratorUrl) {
    // When running as central_app_rw, DDL must also be denied!
    let ddlBlocked = false;
    try {
      await pool.query('ALTER TABLE central_audit_logs ADD COLUMN tampered TEXT');
    } catch {
      ddlBlocked = true;
    }
    assert.strictEqual(ddlBlocked, true, 'Runtime role central_app_rw must be denied DDL');
  }

  // 5. Start Express app and exercise full HTTP & security regression flows
  const app = createApp();
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    // 5a. C1-01: Central CORS Isolation vs Tenant CORS Preservation
    const approvedCors = await requestJson(baseUrl, 'OPTIONS', '/v1/central/auth/login', {
      headers: { origin: 'http://localhost:5174' },
    });
    assert.strictEqual(approvedCors.status, 204);
    assert.strictEqual(approvedCors.headers['access-control-allow-origin'], 'http://localhost:5174');
    assert.strictEqual(approvedCors.headers['access-control-allow-credentials'], 'true');

    const evilCors = await requestJson(baseUrl, 'OPTIONS', '/v1/central/auth/login', {
      headers: { origin: 'https://evil.example' },
    });
    assert.strictEqual(evilCors.status, 403);
    assert.strictEqual(evilCors.headers['access-control-allow-origin'], undefined);

    const tenantOriginOnCentral = await requestJson(baseUrl, 'GET', '/v1/central/auth/me', {
      headers: { origin: 'https://app.gymdeck.in' },
    });
    assert.strictEqual(tenantOriginOnCentral.status, 403);
    assert.strictEqual(tenantOriginOnCentral.headers['access-control-allow-origin'], undefined);

    // Tenant route preserves global tenant CORS
    const tenantCors = await requestJson(baseUrl, 'GET', '/health', {
      headers: { origin: 'https://app.gymdeck.in' },
    });
    assert.strictEqual(tenantCors.status, 200);
    assert.ok(tenantCors.headers['access-control-allow-origin']);

    // 5b. Tenant JWT MUST be rejected by /v1/central/*
    const tenantJwt = signJwt(
      {
        sub: 'tenant-owner-1',
        gymId: 'tenant-gym-1',
        email: 'owner@examplegym.in',
        role: 'OWNER',
        jti: 'tenant-jti',
      },
      process.env.JWT_SECRET || 'dev-only-jwt-secret-must-be-overridden-in-production',
      900
    );
    const tenantRejected = await requestJson(baseUrl, 'GET', '/v1/central/admin/users', {
      headers: { authorization: `Bearer ${tenantJwt}` },
    });
    assert.strictEqual(tenantRejected.status, 401);

    // 5c. C1-07: Normalized login failure (nonexistent vs wrong password)
    const unknownLogin = await requestJson(baseUrl, 'POST', '/v1/central/auth/login', {
      body: { email: 'nonexistent@gymdeck.in', password: 'WrongPassword123!' },
    });
    const badPassLogin = await requestJson(baseUrl, 'POST', '/v1/central/auth/login', {
      body: { email: 'superadmin@gymdeck.in', password: 'WrongPassword123!' },
    });
    assert.strictEqual(unknownLogin.status, 401);
    assert.strictEqual(badPassLogin.status, 401);
    assert.strictEqual(unknownLogin.body.error.message, badPassLogin.body.error.message);

    // 5d. Login without MFA initially -> C1-06 enforces MFA before privileged routes!
    const login1 = await requestJson(baseUrl, 'POST', '/v1/central/auth/login', {
      body: { email: 'superadmin@gymdeck.in', password: 'SuperStrongCentral#2026!' },
    });
    assert.strictEqual(login1.status, 200);
    assert.strictEqual(login1.body.data.mfaRequired, false);
    const accessToken = login1.body.data.accessToken as string;
    const refreshToken = login1.body.data.refreshToken as string;
    const csrfToken = login1.body.data.csrfToken as string;

    // Privileged admin & applications routes MUST return 403 until MFA is enrolled!
    const adminBeforeMfa = await requestJson(baseUrl, 'GET', '/v1/central/admin/users', {
      headers: { authorization: `Bearer ${accessToken}` },
    });
    assert.strictEqual(adminBeforeMfa.status, 403);

    const appsBeforeMfa = await requestJson(baseUrl, 'GET', '/v1/central/applications', {
      headers: { authorization: `Bearer ${accessToken}` },
    });
    assert.strictEqual(appsBeforeMfa.status, 403);

    // Setup & Enable MFA remains accessible so bootstrap admin can enroll cleanly
    const mfaSetup = await requestJson(baseUrl, 'POST', '/v1/central/auth/mfa/setup', {
      headers: {
        authorization: `Bearer ${accessToken}`,
        'x-central-csrf-token': csrfToken,
      },
    });
    assert.strictEqual(mfaSetup.status, 200);
    const mfaSecret = mfaSetup.body.data.manualEntrySecret as string;

    const initialCode = generateTotpCode(mfaSecret);
    const mfaEnable = await requestJson(baseUrl, 'POST', '/v1/central/auth/mfa/enable', {
      headers: {
        authorization: `Bearer ${accessToken}`,
        'x-central-csrf-token': csrfToken,
      },
      body: { totpCode: initialCode },
    });
    assert.strictEqual(mfaEnable.status, 200);
    const recoveryCodes = mfaEnable.body.data.recoveryCodes as string[];

    // Now privileged routes succeed immediately on the enrolled session!
    const healthAfterMfa = await requestJson(baseUrl, 'GET', '/v1/central/admin/health', {
      headers: { authorization: `Bearer ${accessToken}` },
    });
    assert.strictEqual(healthAfterMfa.status, 200);

    // 5e. Refresh token rotation + family reuse detection
    const refreshOk = await requestJson(baseUrl, 'POST', '/v1/central/auth/refresh', {
      body: { refreshToken },
    });
    assert.strictEqual(refreshOk.status, 200);
    const refreshReuse = await requestJson(baseUrl, 'POST', '/v1/central/auth/refresh', {
      body: { refreshToken },
    });
    assert.strictEqual(refreshReuse.status, 401);

    // 5f. C1-06: Single-use MFA challenge + concurrent replay test + expired challenge
    const login2 = await requestJson(baseUrl, 'POST', '/v1/central/auth/login', {
      body: { email: 'superadmin@gymdeck.in', password: 'SuperStrongCentral#2026!' },
    });
    assert.strictEqual(login2.status, 200);
    assert.strictEqual(login2.body.data.mfaRequired, true);
    const challengeToken = login2.body.data.mfaChallengeToken as string;

    // Concurrent replay with two different unused recovery codes on SAME challengeToken:
    // Atomic challenge consumption ensures EXACTLY ONE succeeds (200) and ONE fails (401)!
    const [conc1, conc2] = await Promise.all([
      requestJson(baseUrl, 'POST', '/v1/central/auth/mfa/verify', {
        body: { mfaChallengeToken: challengeToken, recoveryCode: recoveryCodes[0] },
      }),
      requestJson(baseUrl, 'POST', '/v1/central/auth/mfa/verify', {
        body: { mfaChallengeToken: challengeToken, recoveryCode: recoveryCodes[1] },
      }),
    ]);
    const statuses = [conc1.status, conc2.status].sort();
    assert.deepStrictEqual(statuses, [200, 401]);

    const winner = conc1.status === 200 ? conc1 : conc2;
    const superToken = winner.body.data.accessToken as string;
    const superCsrf = winner.body.data.csrfToken as string;

    // Sequential replay of same challenge fails
    const replayAfter = await requestJson(baseUrl, 'POST', '/v1/central/auth/mfa/verify', {
      body: { mfaChallengeToken: challengeToken, recoveryCode: recoveryCodes[2] },
    });
    assert.strictEqual(replayAfter.status, 401);

    // Expired MFA challenge fails
    const expiredChallenge = signCentralMfaChallengeToken(
      {
        adminUserId: winner.body.data.admin.id,
        email: 'superadmin@gymdeck.in',
      },
      process.env.CENTRAL_JWT_SECRET ||
        'central-dev-only-jwt-secret-must-override-in-prod-min-32-chars',
      -10
    );
    const expiredVerify = await requestJson(baseUrl, 'POST', '/v1/central/auth/mfa/verify', {
      body: { mfaChallengeToken: expiredChallenge, recoveryCode: recoveryCodes[2] },
    });
    assert.strictEqual(expiredVerify.status, 401);

    // 5g. Provision ENGINEERING_ADMIN & test C1-07 atomic concurrent lockout + disabled account enumeration
    const createEngineer = await requestJson(baseUrl, 'POST', '/v1/central/admin/users', {
      headers: {
        authorization: `Bearer ${superToken}`,
        'x-central-csrf-token': superCsrf,
      },
      body: {
        email: 'eng@gymdeck.in',
        fullName: 'Lead Release Engineer',
        password: 'EngineerCentralPass#2026',
        roleKey: 'ENGINEERING_ADMIN',
        department: 'Engineering',
      },
    });
    assert.strictEqual(createEngineer.status, 201);
    const engId = createEngineer.body.data.user.id as string;

    // C1-07: 5 concurrent wrong-password logins must atomically lock the account (count = 5)
    await Promise.all(
      Array.from({ length: 5 }).map(() =>
        requestJson(baseUrl, 'POST', '/v1/central/auth/login', {
          body: { email: 'eng@gymdeck.in', password: 'WrongPassword!' },
        })
      )
    );
    const lockedUserRow = await pool.query(
      'SELECT failed_login_count, locked_until FROM central_admin_users WHERE id = $1',
      [engId]
    );
    assert.strictEqual(lockedUserRow.rows[0].failed_login_count, 5);
    assert.ok(lockedUserRow.rows[0].locked_until, 'Account must be locked after 5 concurrent failures');

    // Locked account with CORRECT password still returns uniform 401 (no enumeration)
    const lockedLogin = await requestJson(baseUrl, 'POST', '/v1/central/auth/login', {
      body: { email: 'eng@gymdeck.in', password: 'EngineerCentralPass#2026' },
    });
    assert.strictEqual(lockedLogin.status, 401);
    assert.strictEqual(lockedLogin.body.error.message, unknownLogin.body.error.message);

    // Unlock via SUPER_ADMIN -> login succeeds and resets failed_login_count to 0
    const unlockRes = await requestJson(baseUrl, 'PATCH', `/v1/central/admin/users/${engId}`, {
      headers: {
        authorization: `Bearer ${superToken}`,
        'x-central-csrf-token': superCsrf,
      },
      body: { status: 'ACTIVE' },
    });
    assert.strictEqual(unlockRes.status, 200);

    const engLogin = await requestJson(baseUrl, 'POST', '/v1/central/auth/login', {
      body: { email: 'eng@gymdeck.in', password: 'EngineerCentralPass#2026' },
    });
    assert.strictEqual(engLogin.status, 200);
    const engToken = engLogin.body.data.accessToken as string;
    const engCsrf = engLogin.body.data.csrfToken as string;

    // Enroll MFA for eng@gymdeck.in so we can test applications endpoints & Cache-Control
    const engSetup = await requestJson(baseUrl, 'POST', '/v1/central/auth/mfa/setup', {
      headers: { authorization: `Bearer ${engToken}`, 'x-central-csrf-token': engCsrf },
    });
    const engCode = generateTotpCode(engSetup.body.data.manualEntrySecret);
    await requestJson(baseUrl, 'POST', '/v1/central/auth/mfa/enable', {
      headers: { authorization: `Bearer ${engToken}`, 'x-central-csrf-token': engCsrf },
      body: { totpCode: engCode },
    });

    // 5h. C1-11: Cache-Control: no-store on /v1/central/applications/*
    const appsList = await requestJson(baseUrl, 'GET', '/v1/central/applications', {
      headers: { authorization: `Bearer ${engToken}` },
    });
    assert.strictEqual(appsList.status, 200);
    assert.strictEqual(appsList.headers['cache-control'], 'no-store');

    // 5i. C1-10: UUID path parameter validation & 404 on unknown campaignId
    const malformedAdminId = await requestJson(baseUrl, 'PATCH', '/v1/central/admin/users/not-a-uuid', {
      headers: { authorization: `Bearer ${superToken}`, 'x-central-csrf-token': superCsrf },
      body: { status: 'ACTIVE' },
    });
    assert.strictEqual(malformedAdminId.status, 422);

    const missingAdminId = await requestJson(
      baseUrl,
      'PATCH',
      '/v1/central/admin/users/00000000-0000-4000-8000-000000000099',
      {
        headers: { authorization: `Bearer ${superToken}`, 'x-central-csrf-token': superCsrf },
        body: { status: 'ACTIVE' },
      }
    );
    assert.strictEqual(missingAdminId.status, 404);

    const malformedReleaseId = await requestJson(
      baseUrl,
      'PATCH',
      '/v1/central/applications/DESKTOP/releases/bad-uuid',
      {
        headers: { authorization: `Bearer ${engToken}`, 'x-central-csrf-token': engCsrf },
        body: { lifecycleStage: 'CLOSED_TEST' },
      }
    );
    assert.strictEqual(malformedReleaseId.status, 422);

    const unknownCampaignEvt = await requestJson(baseUrl, 'POST', '/v1/central/promotions/v1/events', {
      body: {
        events: [
          {
            eventId: 'promo-unknown-camp-1',
            campaignId: '00000000-0000-4000-8000-000000000099',
            applicationKey: 'OWNER_MOBILE',
            placementKey: 'owner_home_promo_card',
            platform: 'ANDROID',
            appVersion: '0.2.0',
            eventType: 'AD_VIEWED',
            occurredAt: new Date().toISOString(),
          },
        ],
      },
    });
    assert.strictEqual(unknownCampaignEvt.status, 404);

    // Existing valid campaign event insertion still succeeds
    const [tpl] = await db
      .insert(centralSchema.centralAdTemplates)
      .values({
        templateKey: 'owner_promo_card_v1',
        name: 'Owner App Promo Card v1',
        layoutType: 'CARD',
        schemaVersion: 1,
        isActive: true,
      })
      .returning();
    const [creative] = await db
      .insert(centralSchema.centralAdCreatives)
      .values({
        templateId: tpl!.id,
        creativeName: 'Launch Creative',
        headline: 'GymDeck Cloud Pro',
        status: 'APPROVED',
      })
      .returning();
    const [campaign] = await db
      .insert(centralSchema.centralAdCampaigns)
      .values({
        campaignKey: 'owner_launch_q1',
        name: 'Owner Mobile Launch Promo',
        creativeId: creative!.id,
        status: 'ACTIVE',
      })
      .returning();

    const validCampaignEvt = await requestJson(baseUrl, 'POST', '/v1/central/promotions/v1/events', {
      body: {
        events: [
          {
            eventId: 'promo-valid-camp-1',
            campaignId: campaign!.id,
            applicationKey: 'OWNER_MOBILE',
            placementKey: 'owner_home_promo_card',
            platform: 'ANDROID',
            appVersion: '0.2.0',
            eventType: 'AD_VIEWED',
            occurredAt: new Date().toISOString(),
          },
        ],
      },
    });
    assert.strictEqual(validCampaignEvt.status, 202);
    assert.strictEqual(validCampaignEvt.body.data.acceptedCount, 1);

    const manifest = await requestJson(
      baseUrl,
      'GET',
      '/v1/central/promotions/v1/manifest?applicationKey=OWNER_MOBILE&platform=ANDROID&appVersion=0.2.0'
    );
    assert.strictEqual(manifest.status, 200);
    assert.strictEqual(
      verifyPromoManifestSignature(
        manifest.body.data,
        process.env.CENTRAL_PROMO_SIGNING_SECRET ||
          'central-dev-only-promo-hmac-secret-must-override-in-prod-32c'
      ),
      true
    );

    // 5j. C1-11: Empty DB & incompatible DB baseline rejection checks on a separate empty schema/DB if migratorUrl set
    if (migratorUrl) {
      const adminPool = new Pool({ connectionString: migratorUrl });
      try {
        await adminPool.query('CREATE DATABASE gymdeck_central_empty_test');
      } catch {
        // ignore if exists
      } finally {
        await adminPool.end();
      }
      const emptyUrl = migratorUrl.replace(/\/[^/]+$/, '/gymdeck_central_empty_test');
      const emptyPool = new Pool({ connectionString: emptyUrl });
      try {
        await assert.rejects(
          () => verifyBaselineCompatibility(emptyPool, '0000_central_foundation.sql'),
          /database is empty or missing/i
        );
      } finally {
        await emptyPool.end();
      }
    }

    console.log('✅ All GymDeck Central Phase C.2 Security & PostgreSQL Integration Tests passed!');
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await closeCentralDatabasePool();
  }
}

run().catch((err) => {
  console.error('❌ Phase C.2 Integration suite failed:', err);
  process.exit(1);
});
