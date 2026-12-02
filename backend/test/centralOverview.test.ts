/**
 * GymDeck Central — Executive Overview Backend Integration Tests (Phase D2)
 *
 * Requires `CENTRAL_DATABASE_URL` (and optionally `CENTRAL_MIGRATOR_DATABASE_URL`).
 */

import * as assert from 'assert';
import * as http from 'http';
import { AddressInfo } from 'net';
import { createApp } from '../gateway/src/app';
import { resetCentralConfigCache } from '../shared/central-config';
import {
  closeCentralDatabasePool,
  getCentralDatabase,
  centralSchema,
} from '../shared/central-database';
import { runCentralMigrations } from '../shared/central-database/migrate';
import { generateTotpCode, resetCentralRateLimiters } from '../shared/central-security';
import { bootstrapInitialSuperAdmin } from '../services/central/centralBootstrapAdmin';

async function reqJson(
  baseUrl: string,
  method: string,
  path: string,
  headers: Record<string, string> = {},
  body?: unknown
) {
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: { 'content-type': 'application/json', 'x-skip-rate-limit': 'true', ...headers },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const outHeaders: Record<string, string> = {};
  res.headers.forEach((v, k) => {
    outHeaders[k] = v;
  });
  return { status: res.status, headers: outHeaders, body: (await res.json().catch(() => null)) as any };
}

async function run(): Promise<void> {
  if (!process.env.CENTRAL_DATABASE_URL) {
    console.log('⏭️ Skipping centralOverview.test.ts (CENTRAL_DATABASE_URL not set)');
    return;
  }

  process.env.NODE_ENV = 'test';
  resetCentralRateLimiters();

  if (process.env.CENTRAL_MIGRATOR_DATABASE_URL) {
    const appUrl = process.env.CENTRAL_DATABASE_URL;
    process.env.CENTRAL_DATABASE_URL = process.env.CENTRAL_MIGRATOR_DATABASE_URL;
    resetCentralConfigCache();
    await runCentralMigrations();
    await closeCentralDatabasePool();
    process.env.CENTRAL_DATABASE_URL = appUrl;
    resetCentralConfigCache();
  } else {
    resetCentralConfigCache();
    await runCentralMigrations();
  }

  const db = getCentralDatabase();
  await bootstrapInitialSuperAdmin(
    {
      email: 'overview-super@gymdeck.in',
      fullName: 'Overview Super Admin',
      password: 'OverviewStrongPassword#2026',
    },
    db
  );

  const app = createApp();
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    console.log('🧪 Running GymDeck Central Executive Overview Integration Tests...');

    // 1. Unauthenticated -> 401
    assert.strictEqual((await reqJson(baseUrl, 'GET', '/v1/central/overview')).status, 401);

    // 2. Non-MFA session -> 403
    const login = await reqJson(baseUrl, 'POST', '/v1/central/auth/login', {}, {
      email: 'overview-super@gymdeck.in',
      password: 'OverviewStrongPassword#2026',
    });
    const token = login.body.data.accessToken as string;
    const csrf = login.body.data.csrfToken as string;

    assert.strictEqual(
      (await reqJson(baseUrl, 'GET', '/v1/central/overview', { authorization: `Bearer ${token}` })).status,
      403
    );

    // Enroll MFA
    const setup = await reqJson(baseUrl, 'POST', '/v1/central/auth/mfa/setup', {
      authorization: `Bearer ${token}`,
      'x-central-csrf-token': csrf,
    });
    await reqJson(
      baseUrl,
      'POST',
      '/v1/central/auth/mfa/enable',
      { authorization: `Bearer ${token}`, 'x-central-csrf-token': csrf },
      { totpCode: generateTotpCode(setup.body.data.manualEntrySecret) }
    );

    // 3. Invalid query params -> 422
    assert.strictEqual(
      (
        await reqJson(baseUrl, 'GET', '/v1/central/overview?trendDays=2', {
          authorization: `Bearer ${token}`,
        })
      ).status,
      422
    );

    // 4. Empty dataset -> honest zero counts, empty trends, IN_DEVELOPMENT apps, Cache-Control: no-store
    const emptyOv = await reqJson(baseUrl, 'GET', '/v1/central/overview', {
      authorization: `Bearer ${token}`,
    });
    assert.strictEqual(emptyOv.status, 200);
    assert.strictEqual(emptyOv.headers['cache-control'], 'no-store');
    assert.strictEqual(emptyOv.body.data.summary.registeredOwners, 0);
    assert.strictEqual(emptyOv.body.data.summary.registeredGyms, 0);
    assert.strictEqual(emptyOv.body.data.summary.installations.total, 0);
    assert.strictEqual(emptyOv.body.data.trends.installations.length, 0);
    assert.strictEqual(emptyOv.body.data.applications.length, 3);
    assert.strictEqual(
      emptyOv.body.data.applications.every(
        (a: any) => a.lifecycleState === 'IN_DEVELOPMENT' && a.isPubliclyPublished === false
      ),
      true
    );

    // 5. Seed test vs production installations + ambiguous non-PRODUCTION row
    const apps = await db.select().from(centralSchema.centralApplications);
    const desktopApp = apps.find((a) => a.applicationKey === 'DESKTOP')!;
    const ownerApp = apps.find((a) => a.applicationKey === 'OWNER_MOBILE')!;

    await db.insert(centralSchema.centralOwnerAccounts).values({
      email: 'owner1@examplegym.in',
      fullName: 'Owner One',
    });
    await db.insert(centralSchema.centralGymRegistry).values({
      externalGymId: 'gym-ext-001',
      gymName: 'Iron Works',
    });

    await db.insert(centralSchema.centralInstallations).values([
      {
        installationId: 'inst-test-001',
        applicationId: desktopApp.id,
        applicationKey: 'DESKTOP',
        distributionChannel: 'MICROSOFT_STORE',
        releaseTrack: 'INTERNAL',
        platform: 'WINDOWS',
        appVersion: '0.9.0-internal.1',
        isTestInstallation: true,
      },
      {
        installationId: 'inst-ambiguous-002',
        applicationId: ownerApp.id,
        applicationKey: 'OWNER_MOBILE',
        distributionChannel: 'GOOGLE_PLAY',
        releaseTrack: 'CLOSED_TEST',
        platform: 'ANDROID',
        appVersion: '0.2.0-rc.1',
        isTestInstallation: false, // Even if flag is false, CLOSED_TEST must NOT count as production!
      },
      {
        installationId: 'inst-prod-003',
        applicationId: desktopApp.id,
        applicationKey: 'DESKTOP',
        distributionChannel: 'MICROSOFT_STORE',
        releaseTrack: 'PRODUCTION',
        platform: 'WINDOWS',
        appVersion: '1.0.0',
        isTestInstallation: false,
      },
    ]);

    const populated = await reqJson(baseUrl, 'GET', '/v1/central/overview?activityLimit=2&activityOffset=0', {
      authorization: `Bearer ${token}`,
    });
    assert.strictEqual(populated.status, 200);
    assert.strictEqual(populated.body.data.summary.registeredOwners, 1);
    assert.strictEqual(populated.body.data.summary.registeredGyms, 1);
    assert.strictEqual(populated.body.data.summary.installations.total, 3);
    assert.strictEqual(populated.body.data.summary.installations.test, 2);
    assert.strictEqual(populated.body.data.summary.installations.production, 1);
    assert.strictEqual(populated.body.data.recentActivity.items.length, 2);

    // Ensure zero PII keys in recentActivity items
    const firstActivity = populated.body.data.recentActivity.items[0];
    assert.strictEqual('actorEmail' in firstActivity, false);
    assert.strictEqual('ipAddress' in firstActivity, false);
    assert.strictEqual('metadata' in firstActivity, false);

    console.log('✅ All GymDeck Central Executive Overview Integration Tests passed!');
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await closeCentralDatabasePool();
  }
}

run().catch((err) => {
  console.error('❌ Overview integration test failed:', err);
  process.exit(1);
});
