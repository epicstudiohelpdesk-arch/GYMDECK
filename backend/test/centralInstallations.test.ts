/**
 * GymDeck Central — Phase D3 Installation Intelligence & Device Registry Integration Tests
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
    console.log('⏭️ Skipping centralInstallations.test.ts (CENTRAL_DATABASE_URL not set)');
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
      email: 'd3-super@gymdeck.in',
      fullName: 'D3 Super Admin',
      password: 'D3StrongPassword#2026!',
    },
    db
  );

  const app = createApp();
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    console.log('🧪 Running GymDeck Central Phase D3 Integration Tests...');

    // 1. Unauthenticated -> 401
    assert.strictEqual((await reqJson(baseUrl, 'GET', '/v1/central/installations')).status, 401);
    assert.strictEqual((await reqJson(baseUrl, 'GET', '/v1/central/devices')).status, 401);

    // 2. Non-MFA -> 403
    const login = await reqJson(baseUrl, 'POST', '/v1/central/auth/login', {}, {
      email: 'd3-super@gymdeck.in',
      password: 'D3StrongPassword#2026!',
    });
    const superToken = login.body.data.accessToken as string;
    const superCsrf = login.body.data.csrfToken as string;

    assert.strictEqual(
      (await reqJson(baseUrl, 'GET', '/v1/central/installations/analytics', {
        authorization: `Bearer ${superToken}`,
      })).status,
      403
    );

    const setup = await reqJson(baseUrl, 'POST', '/v1/central/auth/mfa/setup', {
      authorization: `Bearer ${superToken}`,
      'x-central-csrf-token': superCsrf,
    });
    await reqJson(
      baseUrl,
      'POST',
      '/v1/central/auth/mfa/enable',
      { authorization: `Bearer ${superToken}`, 'x-central-csrf-token': superCsrf },
      { totpCode: generateTotpCode(setup.body.data.manualEntrySecret) }
    );

    // 3. Permission enforcement: MARKETING_ADMIN does NOT have central.installations.read -> 403
    await reqJson(
      baseUrl,
      'POST',
      '/v1/central/admin/users',
      { authorization: `Bearer ${superToken}`, 'x-central-csrf-token': superCsrf },
      {
        email: 'mkt-d3@gymdeck.in',
        fullName: 'Marketing Admin',
        password: 'MarketingPass#2026!',
        roleKey: 'MARKETING_ADMIN',
      }
    );
    const mktLogin = await reqJson(baseUrl, 'POST', '/v1/central/auth/login', {}, {
      email: 'mkt-d3@gymdeck.in',
      password: 'MarketingPass#2026!',
    });
    const mktToken = mktLogin.body.data.accessToken as string;
    const mktCsrf = mktLogin.body.data.csrfToken as string;
    const mktSetup = await reqJson(baseUrl, 'POST', '/v1/central/auth/mfa/setup', {
      authorization: `Bearer ${mktToken}`,
      'x-central-csrf-token': mktCsrf,
    });
    await reqJson(
      baseUrl,
      'POST',
      '/v1/central/auth/mfa/enable',
      { authorization: `Bearer ${mktToken}`, 'x-central-csrf-token': mktCsrf },
      { totpCode: generateTotpCode(mktSetup.body.data.manualEntrySecret) }
    );

    assert.strictEqual(
      (await reqJson(baseUrl, 'GET', '/v1/central/installations', {
        authorization: `Bearer ${mktToken}`,
      })).status,
      403
    );
    assert.strictEqual(
      (await reqJson(baseUrl, 'GET', '/v1/central/devices', {
        authorization: `Bearer ${mktToken}`,
      })).status,
      403
    );

    // 4. Empty DB state + Cache-Control: no-store
    const emptyAnalytics = await reqJson(baseUrl, 'GET', '/v1/central/installations/analytics', {
      authorization: `Bearer ${superToken}`,
    });
    assert.strictEqual(emptyAnalytics.status, 200);
    assert.strictEqual(emptyAnalytics.headers['cache-control'], 'no-store');
    assert.strictEqual(emptyAnalytics.body.data.summary.totalInstallations, 0);
    assert.strictEqual(emptyAnalytics.body.data.summary.registeredDevices, 0);

    // 5. Invalid params -> 422; nonexistent UUID -> 404
    assert.strictEqual(
      (await reqJson(baseUrl, 'GET', '/v1/central/installations/not-a-uuid', {
        authorization: `Bearer ${superToken}`,
      })).status,
      422
    );
    assert.strictEqual(
      (await reqJson(baseUrl, 'GET', '/v1/central/devices/not-a-uuid', {
        authorization: `Bearer ${superToken}`,
      })).status,
      422
    );
    assert.strictEqual(
      (await reqJson(
        baseUrl,
        'GET',
        '/v1/central/installations/00000000-0000-4000-8000-000000000099',
        { authorization: `Bearer ${superToken}` }
      )).status,
      404
    );

    // 6. Seed devices + installations (including multi-install device, incomplete device, ambiguous CLOSED_TEST)
    const apps = await db.select().from(centralSchema.centralApplications);
    const desktopApp = apps.find((a) => a.applicationKey === 'DESKTOP')!;
    const ownerApp = apps.find((a) => a.applicationKey === 'OWNER_MOBILE')!;

    const [devComplete] = await db
      .insert(centralSchema.centralDevices)
      .values({
        deviceFingerprintHash: 'SECRET_RAW_FINGERPRINT_MUST_NEVER_LEAK_1',
        platform: 'WINDOWS',
        osVersion: 'Windows 11 24H2',
        deviceModel: 'ThinkPad T14',
        architecture: 'x64',
      })
      .returning();

    const [devIncomplete] = await db
      .insert(centralSchema.centralDevices)
      .values({
        deviceFingerprintHash: 'SECRET_RAW_FINGERPRINT_MUST_NEVER_LEAK_2',
        platform: 'ANDROID',
      })
      .returning();

    const [inst1, inst2] = await db
      .insert(centralSchema.centralInstallations)
      .values([
        {
          installationId: 'win-test-install-001',
          applicationId: desktopApp.id,
          applicationKey: 'DESKTOP',
          deviceId: devComplete!.id,
          distributionChannel: 'MICROSOFT_STORE',
          releaseTrack: 'INTERNAL',
          platform: 'WINDOWS',
          appVersion: '0.9.0-internal.1',
          isTestInstallation: true,
          metadata: { email: 'leak@example.com', buildChannel: 'nightly' },
        },
        {
          installationId: 'win-prod-install-002',
          applicationId: desktopApp.id,
          applicationKey: 'DESKTOP',
          deviceId: devComplete!.id,
          distributionChannel: 'MICROSOFT_STORE',
          releaseTrack: 'PRODUCTION',
          platform: 'WINDOWS',
          appVersion: '1.0.0',
          isTestInstallation: false,
        },
        {
          installationId: 'android-ambig-install-003',
          applicationId: ownerApp.id,
          applicationKey: 'OWNER_MOBILE',
          deviceId: devIncomplete!.id,
          distributionChannel: 'GOOGLE_PLAY',
          releaseTrack: 'CLOSED_TEST',
          platform: 'ANDROID',
          appVersion: '0.2.0-rc.1',
          isTestInstallation: false, // CLOSED_TEST must still classify as TEST
        },
      ])
      .returning();

    // 7. Verify analytics separation & no duplicate device counts
    const analytics = await reqJson(baseUrl, 'GET', '/v1/central/installations/analytics', {
      authorization: `Bearer ${superToken}`,
    });
    assert.strictEqual(analytics.status, 200);
    assert.strictEqual(analytics.body.data.summary.totalInstallations, 3);
    assert.strictEqual(analytics.body.data.summary.productionInstallations, 1);
    assert.strictEqual(analytics.body.data.summary.testInstallations, 2);
    assert.strictEqual(analytics.body.data.summary.registeredDevices, 2);

    // 8. Verify search, filter, pagination, and PII/fingerprint redaction
    const filtered = await reqJson(
      baseUrl,
      'GET',
      '/v1/central/installations?search=win-test&environment=TEST',
      { authorization: `Bearer ${superToken}` }
    );
    assert.strictEqual(filtered.status, 200);
    assert.strictEqual(filtered.body.data.items.length, 1);
    assert.strictEqual('email' in filtered.body.data.items[0].metadata, false);
    assert.strictEqual(filtered.body.data.items[0].metadata.buildChannel, 'nightly');

    // Seed 25 telemetry events with sensitive payload & verify bounded <= 20 and NO raw payload returned
    const telemetryRows = Array.from({ length: 25 }).map((_, idx) => ({
      eventId: `d31-evt-${idx}`,
      installationId: 'win-test-install-001',
      applicationKey: 'DESKTOP',
      releaseTrack: 'INTERNAL',
      platform: 'WINDOWS',
      appVersion: '0.9.0-internal.1',
      eventType: 'HEARTBEAT',
      isTestEvent: true,
      payload: { secretToken: 'MUST_NEVER_APPEAR', memberPhone: '+919999999999' },
      occurredAt: new Date(Date.now() - idx * 1000),
    }));
    await db.insert(centralSchema.centralTelemetryEvents).values(telemetryRows);

    // Also seed a stale-heartbeat device (>48h old) & unlinked device to verify 24h status window
    const [staleDev] = await db
      .insert(centralSchema.centralDevices)
      .values({
        deviceFingerprintHash: 'SECRET_STALE_HASH',
        platform: 'LINUX',
        osVersion: 'Ubuntu 24.04',
      })
      .returning();
    await db.insert(centralSchema.centralInstallations).values({
      installationId: 'linux-stale-004',
      applicationId: desktopApp.id,
      applicationKey: 'DESKTOP',
      deviceId: staleDev!.id,
      distributionChannel: 'DIRECT_MSI',
      releaseTrack: 'DEV',
      platform: 'LINUX',
      appVersion: '0.8.0',
      status: 'ACTIVE',
      isTestInstallation: true,
      lastHeartbeatAt: new Date(Date.now() - 48 * 60 * 60 * 1000),
    });

    const [unlinkedDev] = await db
      .insert(centralSchema.centralDevices)
      .values({
        deviceFingerprintHash: 'SECRET_UNLINKED_HASH',
        platform: 'IOS',
      })
      .returning();

    const instDetail = await reqJson(
      baseUrl,
      'GET',
      `/v1/central/installations/${inst1!.id}`,
      { authorization: `Bearer ${superToken}` }
    );
    assert.strictEqual(instDetail.status, 200);
    assert.strictEqual(instDetail.headers['cache-control'], 'no-store');
    assert.strictEqual(instDetail.body.data.recentEvents.length, 20, 'Events must be bounded to 20');
    assert.strictEqual('payload' in instDetail.body.data.recentEvents[0], false);
    assert.strictEqual(
      JSON.stringify(instDetail.body).includes('MUST_NEVER_APPEAR'),
      false,
      'Raw telemetry payload must NEVER be exposed'
    );
    assert.strictEqual(
      JSON.stringify(instDetail.body).includes('SECRET_RAW_FINGERPRINT'),
      false,
      'Raw deviceFingerprintHash must NEVER be exposed'
    );

    const staleDevDetail = await reqJson(
      baseUrl,
      'GET',
      `/v1/central/devices/${staleDev!.id}`,
      { authorization: `Bearer ${superToken}` }
    );
    assert.strictEqual(staleDevDetail.status, 200);
    assert.strictEqual(staleDevDetail.body.data.device.derivedStatus, 'INACTIVE');

    const unlinkedDevDetail = await reqJson(
      baseUrl,
      'GET',
      `/v1/central/devices/${unlinkedDev!.id}`,
      { authorization: `Bearer ${superToken}` }
    );
    assert.strictEqual(unlinkedDevDetail.status, 200);
    assert.strictEqual(unlinkedDevDetail.body.data.device.derivedStatus, 'UNLINKED');

    const devicesRes = await reqJson(
      baseUrl,
      'GET',
      '/v1/central/devices?applicationKey=DESKTOP',
      { authorization: `Bearer ${superToken}` }
    );
    assert.strictEqual(devicesRes.status, 200);
    assert.strictEqual(devicesRes.body.data.items.length, 2);
    const completeInList = devicesRes.body.data.items.find((d: any) => d.id === devComplete!.id);
    const staleInList = devicesRes.body.data.items.find((d: any) => d.id === staleDev!.id);
    assert.strictEqual(completeInList.installationCount, 2);
    assert.strictEqual(completeInList.derivedStatus, 'ACTIVE');
    assert.strictEqual(staleInList.derivedStatus, 'INACTIVE');
    assert.strictEqual(
      JSON.stringify(devicesRes.body).includes('SECRET_RAW_FINGERPRINT'),
      false
    );

    const devDetail = await reqJson(
      baseUrl,
      'GET',
      `/v1/central/devices/${devIncomplete!.id}`,
      { authorization: `Bearer ${superToken}` }
    );
    assert.strictEqual(devDetail.status, 200);
    assert.strictEqual(devDetail.body.data.device.metadataComplete, false);
    assert.strictEqual(devDetail.body.data.installations.length, 1);
    assert.strictEqual(inst2!.id.length > 0, true);

    console.log('✅ All GymDeck Central Phase D3 Integration Tests passed!');
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await closeCentralDatabasePool();
  }
}

run().catch((err) => {
  console.error('❌ Phase D3 integration tests failed:', err);
  process.exit(1);
});
