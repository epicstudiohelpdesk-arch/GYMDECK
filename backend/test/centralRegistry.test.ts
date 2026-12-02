/**
 * GymDeck Central — Phase D4.1 Owner & Gym Registry Integration Tests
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

async function loginAndEnroll(
  baseUrl: string,
  email: string,
  password: string
): Promise<{ token: string; csrf: string }> {
  const login = await reqJson(baseUrl, 'POST', '/v1/central/auth/login', {}, { email, password });
  const token = login.body.data.accessToken as string;
  const csrf = login.body.data.csrfToken as string;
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
  return { token, csrf };
}

async function run(): Promise<void> {
  if (!process.env.CENTRAL_DATABASE_URL) {
    console.log('⏭️ Skipping centralRegistry.test.ts (CENTRAL_DATABASE_URL not set)');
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
      email: 'd41-super@gymdeck.in',
      fullName: 'D41 Super Admin',
      password: 'D41StrongPassword#2026!',
    },
    db
  );

  const app = createApp();
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    console.log('🧪 Running GymDeck Central Phase D4.1 Owner & Gym Registry Tests...');

    // 1. Unauthenticated -> 401
    assert.strictEqual((await reqJson(baseUrl, 'GET', '/v1/central/owners')).status, 401);
    assert.strictEqual((await reqJson(baseUrl, 'GET', '/v1/central/gyms')).status, 401);

    // 2. Non-MFA -> 403
    const superLoginRaw = await reqJson(baseUrl, 'POST', '/v1/central/auth/login', {}, {
      email: 'd41-super@gymdeck.in',
      password: 'D41StrongPassword#2026!',
    });
    assert.strictEqual(
      (await reqJson(baseUrl, 'GET', '/v1/central/owners', {
        authorization: `Bearer ${superLoginRaw.body.data.accessToken}`,
      })).status,
      403
    );

    const setup = await reqJson(baseUrl, 'POST', '/v1/central/auth/mfa/setup', {
      authorization: `Bearer ${superLoginRaw.body.data.accessToken}`,
      'x-central-csrf-token': superLoginRaw.body.data.csrfToken,
    });
    await reqJson(
      baseUrl,
      'POST',
      '/v1/central/auth/mfa/enable',
      {
        authorization: `Bearer ${superLoginRaw.body.data.accessToken}`,
        'x-central-csrf-token': superLoginRaw.body.data.csrfToken,
      },
      { totpCode: generateTotpCode(setup.body.data.manualEntrySecret) }
    );
    const superToken = superLoginRaw.body.data.accessToken as string;
    const superCsrf = superLoginRaw.body.data.csrfToken as string;

    // 3. Provision MARKETING_ADMIN (denied) and ANALYST (allowed, but email masked!)
    await reqJson(
      baseUrl,
      'POST',
      '/v1/central/admin/users',
      { authorization: `Bearer ${superToken}`, 'x-central-csrf-token': superCsrf },
      {
        email: 'mkt-d41@gymdeck.in',
        fullName: 'Marketing User',
        password: 'MarketingPass#2026!',
        roleKey: 'MARKETING_ADMIN',
      }
    );
    await reqJson(
      baseUrl,
      'POST',
      '/v1/central/admin/users',
      { authorization: `Bearer ${superToken}`, 'x-central-csrf-token': superCsrf },
      {
        email: 'analyst-d41@gymdeck.in',
        fullName: 'Analyst User',
        password: 'AnalystPass#2026!',
        roleKey: 'ANALYST',
      }
    );

    const { token: mktToken } = await loginAndEnroll(baseUrl, 'mkt-d41@gymdeck.in', 'MarketingPass#2026!');
    const { token: analystToken } = await loginAndEnroll(baseUrl, 'analyst-d41@gymdeck.in', 'AnalystPass#2026!');

    assert.strictEqual(
      (await reqJson(baseUrl, 'GET', '/v1/central/owners', { authorization: `Bearer ${mktToken}` })).status,
      403
    );
    assert.strictEqual(
      (await reqJson(baseUrl, 'GET', '/v1/central/gyms', { authorization: `Bearer ${mktToken}` })).status,
      403
    );

    // 4. Invalid UUID -> 422, Missing UUID -> 404
    assert.strictEqual(
      (await reqJson(baseUrl, 'GET', '/v1/central/owners/not-a-uuid', { authorization: `Bearer ${superToken}` })).status,
      422
    );
    assert.strictEqual(
      (await reqJson(baseUrl, 'GET', '/v1/central/gyms/not-a-uuid', { authorization: `Bearer ${superToken}` })).status,
      422
    );
    assert.strictEqual(
      (await reqJson(baseUrl, 'GET', '/v1/central/owners/00000000-0000-4000-8000-000000000099', {
        authorization: `Bearer ${superToken}`,
      })).status,
      404
    );
    assert.strictEqual(
      (await reqJson(baseUrl, 'GET', '/v1/central/gyms/00000000-0000-4000-8000-000000000099', {
        authorization: `Bearer ${superToken}`,
      })).status,
      404
    );

    // 5. Seed multi-gym owner & multi-owner gym + installations + phone (phone must NEVER leak!)
    const [owner1] = await db
      .insert(centralSchema.centralOwnerAccounts)
      .values({
        externalOwnerId: 'ext-owner-1',
        email: 'alex.founder@ironworks.in',
        fullName: 'Alex Founder',
        phone: '+919876543210',
        accountStatus: 'ACTIVE',
      })
      .returning();

    const [owner2] = await db
      .insert(centralSchema.centralOwnerAccounts)
      .values({
        externalOwnerId: 'ext-owner-2',
        email: 'priya.partner@ironworks.in',
        fullName: 'Priya Partner',
        accountStatus: 'ACTIVE',
      })
      .returning();

    const [gym1, gym2] = await db
      .insert(centralSchema.centralGymRegistry)
      .values([
        {
          externalGymId: 'gym-iron-north',
          gymName: 'IronWorks North',
          city: 'Bengaluru',
          status: 'ACTIVE',
        },
        {
          externalGymId: 'gym-iron-south',
          gymName: 'IronWorks South',
          city: 'Bengaluru',
          status: 'ACTIVE',
        },
      ])
      .returning();

    await db.insert(centralSchema.centralOwnerGymLinks).values([
      {
        ownerAccountId: owner1!.id,
        gymRegistryId: gym1!.id,
        relationshipRole: 'PRIMARY_OWNER',
        isPrimary: true,
      },
      {
        ownerAccountId: owner1!.id,
        gymRegistryId: gym2!.id,
        relationshipRole: 'PRIMARY_OWNER',
        isPrimary: true,
      },
      {
        ownerAccountId: owner2!.id,
        gymRegistryId: gym1!.id,
        relationshipRole: 'CO_OWNER',
        isPrimary: false,
      },
    ]);

    const apps = await db.select().from(centralSchema.centralApplications);
    const desktopApp = apps.find((a) => a.applicationKey === 'DESKTOP')!;
    await db.insert(centralSchema.centralInstallations).values({
      installationId: 'd41-win-gym1',
      applicationId: desktopApp.id,
      applicationKey: 'DESKTOP',
      gymRegistryId: gym1!.id,
      distributionChannel: 'MICROSOFT_STORE',
      releaseTrack: 'INTERNAL',
      platform: 'WINDOWS',
      appVersion: '0.9.0',
      isTestInstallation: true,
    });

    // 6. SUPER_ADMIN sees full email, no phone, accurate multi-gym counts, Cache-Control: no-store
    const superOwners = await reqJson(baseUrl, 'GET', '/v1/central/owners?search=Alex', {
      authorization: `Bearer ${superToken}`,
    });
    assert.strictEqual(superOwners.status, 200);
    assert.strictEqual(superOwners.headers['cache-control'], 'no-store');
    assert.strictEqual(superOwners.body.data.items.length, 1);
    assert.strictEqual(superOwners.body.data.items[0].email, 'alex.founder@ironworks.in');
    assert.strictEqual(superOwners.body.data.items[0].emailMasked, false);
    assert.strictEqual(superOwners.body.data.items[0].gymCount, 2);
    assert.strictEqual(superOwners.body.data.items[0].installationCount, 1);
    assert.strictEqual(JSON.stringify(superOwners.body).includes('9876543210'), false);

    // 7. ANALYST sees masked email and CANNOT enumerate by email substring in search!
    const analystOwners = await reqJson(baseUrl, 'GET', '/v1/central/owners?search=Alex', {
      authorization: `Bearer ${analystToken}`,
    });
    assert.strictEqual(analystOwners.status, 200);
    assert.strictEqual(analystOwners.body.data.items[0].email, 'al***@ironworks.in');
    assert.strictEqual(analystOwners.body.data.items[0].emailMasked, true);

    const analystEmailProbe = await reqJson(
      baseUrl,
      'GET',
      '/v1/central/owners?search=alex.founder@ironworks.in',
      { authorization: `Bearer ${analystToken}` }
    );
    assert.strictEqual(analystEmailProbe.body.data.items.length, 0);

    // 8. Gym list & detail (no duplicate counts with multiple owners, email masked for Analyst)
    const superGyms = await reqJson(baseUrl, 'GET', '/v1/central/gyms?applicationKey=DESKTOP', {
      authorization: `Bearer ${superToken}`,
    });
    assert.strictEqual(superGyms.status, 200);
    assert.strictEqual(superGyms.headers['cache-control'], 'no-store');
    assert.strictEqual(superGyms.body.data.items.length, 1);
    assert.strictEqual(superGyms.body.data.items[0].ownerCount, 2);
    assert.strictEqual(superGyms.body.data.items[0].installationCount, 1);

    const analystGymDetail = await reqJson(baseUrl, 'GET', `/v1/central/gyms/${gym1!.id}`, {
      authorization: `Bearer ${analystToken}`,
    });
    assert.strictEqual(analystGymDetail.status, 200);
    assert.strictEqual(analystGymDetail.body.data.owners.length, 2);
    assert.strictEqual(analystGymDetail.body.data.owners[0].emailMasked, true);

    const superOwnerDetail = await reqJson(baseUrl, 'GET', `/v1/central/owners/${owner1!.id}`, {
      authorization: `Bearer ${superToken}`,
    });
    assert.strictEqual(superOwnerDetail.status, 200);
    assert.strictEqual(superOwnerDetail.body.data.gyms.length, 2);
    assert.strictEqual(superOwnerDetail.body.data.installations.length, 1);

    console.log('✅ All GymDeck Central Phase D4.1 Owner & Gym Registry Tests passed!');
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await closeCentralDatabasePool();
  }
}

run().catch((err) => {
  console.error('❌ Phase D4.1 registry tests failed:', err);
  process.exit(1);
});
