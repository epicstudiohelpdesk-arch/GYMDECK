/**
 * GymDeck Central — Phase D8: Engineering & System Health + Company Administration Tests
 */

import assert from 'node:assert/strict';
import http from 'node:http';
import express from 'express';
import { resetCentralConfigCache } from '../shared/central-config';
import { closeCentralDatabasePool, getCentralDatabase } from '../shared/central-database';
import { runCentralMigrations } from '../shared/central-database/migrate';
import * as centralSchema from '../shared/central-database/schema';
import { signCentralAccessToken } from '../shared/central-security';
import { errorHandler } from '../gateway/src/middleware/errorHandler';
import centralRouter from '../gateway/src/routes/central';

const CENTRAL_ADMIN_URL = process.env.CENTRAL_TEST_ADMIN_URL;
const CENTRAL_APP_URL = process.env.CENTRAL_TEST_APP_URL;

async function httpJson(
  baseUrl: string,
  path: string,
  options: { method?: string; token?: string; body?: unknown } = {}
) {
  const res = await fetch(`${baseUrl}${path}`, {
    method: options.method ?? 'GET',
    headers: {
      ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
    },
    body: options.body ? JSON.stringify(options.body) : undefined,
  });
  const text = await res.text();
  let json: any = null;
  try {
    json = JSON.parse(text);
  } catch {
    json = text;
  }
  return { status: res.status, headers: res.headers, body: json };
}

async function main() {
  if (!CENTRAL_ADMIN_URL || !CENTRAL_APP_URL) {
    console.log('⏭️ Skipping centralD8.test.ts (CENTRAL_TEST_ADMIN_URL / CENTRAL_TEST_APP_URL not set)');
    return;
  }

  console.log('🧪 Running GymDeck Central Phase D8 Integration Tests...');

  process.env.CENTRAL_JWT_SECRET =
    process.env.CENTRAL_JWT_SECRET || 'test-central-jwt-secret-must-be-at-least-32-chars';
  process.env.CENTRAL_DATABASE_URL = CENTRAL_ADMIN_URL;
  resetCentralConfigCache();

  await runCentralMigrations();
  await closeCentralDatabasePool();

  process.env.CENTRAL_DATABASE_URL = CENTRAL_APP_URL;
  resetCentralConfigCache();

  const db = getCentralDatabase();
  const passwordHash = '$argon2id$v=19$m=65536,t=3,p=1$dGVzdHNhbHQ$dGVzdGhhc2g';

  const createAdminToken = async (
    email: string,
    roleKey:
      | 'SUPER_ADMIN'
      | 'CUSTOMER_OPERATIONS'
      | 'ENGINEERING_ADMIN'
      | 'ANALYST'
      | 'MARKETING_ADMIN'
  ) => {
    const [adminUser] = await db
      .insert(centralSchema.centralAdminUsers)
      .values({
        email,
        fullName: `${roleKey} User`,
        passwordHash,
        roleKey,
        mfaEnabled: true,
        status: 'ACTIVE',
      })
      .returning();
    const [session] = await db
      .insert(centralSchema.centralAdminSessions)
      .values({
        adminUserId: adminUser!.id,
        csrfTokenHash: `csrf-${email}-${Date.now()}`,
        mfaVerifiedAt: new Date(),
        expiresAt: new Date(Date.now() + 3600_000),
      })
      .returning();
    const token = signCentralAccessToken(
      {
        adminUserId: adminUser!.id,
        email: adminUser!.email,
        roleKey,
        sessionId: session!.id,
      },
      process.env.CENTRAL_JWT_SECRET!,
      900
    );
    return { adminUser: adminUser!, session: session!, token };
  };

  const superAdmin = await createAdminToken('super-d8@gymdeck.internal', 'SUPER_ADMIN');
  const engAdmin = await createAdminToken('eng-d8@gymdeck.internal', 'ENGINEERING_ADMIN');
  const custOps = await createAdminToken('ops-d8@gymdeck.internal', 'CUSTOMER_OPERATIONS');
  const mktAdmin = await createAdminToken('mkt-d8@gymdeck.internal', 'MARKETING_ADMIN');
  const analyst = await createAdminToken('analyst-d8@gymdeck.internal', 'ANALYST');

  const app = express();
  app.use(express.json());
  app.use('/v1/central', centralRouter);
  app.use(errorHandler);

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address() as { port: number };
  const baseUrl = `http://127.0.0.1:${address.port}`;

  try {
    // 1. Engineering Health & Config Redaction
    const engOv = await httpJson(baseUrl, '/v1/central/engineering/overview', {
      token: engAdmin.token,
    });
    assert.equal(engOv.status, 200);
    assert.equal(engOv.body.data.components.centralDatabase.status, 'HEALTHY');

    const engCfg = await httpJson(baseUrl, '/v1/central/engineering/configuration', {
      token: engAdmin.token,
    });
    assert.equal(engCfg.status, 200);
    assert.ok(!JSON.stringify(engCfg.body).includes('PRIVATE KEY'));
    assert.ok(!JSON.stringify(engCfg.body).includes('admin_pass'));

    // MARKETING_ADMIN & ANALYST cannot access engineering configuration (403)
    const mktCfg = await httpJson(baseUrl, '/v1/central/engineering/configuration', {
      token: mktAdmin.token,
    });
    assert.equal(mktCfg.status, 403);

    const analystCfg = await httpJson(baseUrl, '/v1/central/engineering/configuration', {
      token: analyst.token,
    });
    assert.equal(analystCfg.status, 403);

    // 2. Company Administration RBAC & Invite
    const opsAdmins = await httpJson(baseUrl, '/v1/central/company/admins', {
      token: custOps.token,
    });
    assert.equal(opsAdmins.status, 200);
    assert.ok(!JSON.stringify(opsAdmins.body).includes(passwordHash));

    const engInvite = await httpJson(baseUrl, '/v1/central/company/admins/invite', {
      method: 'POST',
      token: engAdmin.token,
      body: { email: 'nope@gymdeck.internal', fullName: 'Nope', roleKey: 'ANALYST' },
    });
    assert.equal(engInvite.status, 403);

    const invited = await httpJson(baseUrl, '/v1/central/company/admins/invite', {
      method: 'POST',
      token: superAdmin.token,
      body: { email: 'new-d8@gymdeck.internal', fullName: 'New Admin', roleKey: 'ANALYST' },
    });
    assert.equal(invited.status, 201);
    assert.equal(invited.body.data.emailDeliveryStatus, 'NOT_CONFIGURED_MANUAL_ONBOARDING');
    const newAdminId = invited.body.data.id as string;

    // 3. Self-role-change forbidden (403)
    const selfRole = await httpJson(
      baseUrl,
      `/v1/central/company/admins/${superAdmin.adminUser.id}/role`,
      { method: 'PATCH', token: superAdmin.token, body: { roleKey: 'ANALYST' } }
    );
    assert.equal(selfRole.status, 403);

    // 4. Role update + suspend + reactivate
    const roleUpdated = await httpJson(
      baseUrl,
      `/v1/central/company/admins/${newAdminId}/role`,
      { method: 'PATCH', token: superAdmin.token, body: { roleKey: 'CUSTOMER_OPERATIONS' } }
    );
    assert.equal(roleUpdated.status, 200);
    assert.equal(roleUpdated.body.data.roleKey, 'CUSTOMER_OPERATIONS');

    const suspended = await httpJson(
      baseUrl,
      `/v1/central/company/admins/${newAdminId}/suspend`,
      { method: 'POST', token: superAdmin.token }
    );
    assert.equal(suspended.status, 200);
    assert.equal(suspended.body.data.status, 'SUSPENDED');

    const reactivated = await httpJson(
      baseUrl,
      `/v1/central/company/admins/${newAdminId}/reactivate`,
      { method: 'POST', token: superAdmin.token }
    );
    assert.equal(reactivated.status, 200);
    assert.equal(reactivated.body.data.status, 'ACTIVE');

    // 5. Session revocation
    const revSess = await httpJson(
      baseUrl,
      `/v1/central/company/sessions/${mktAdmin.session.id}/revoke`,
      { method: 'POST', token: superAdmin.token }
    );
    assert.equal(revSess.status, 200);
    assert.ok(revSess.body.data.revokedAt);

    console.log('✅ All Phase D8 Engineering & Company Administration Tests passed!');
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await closeCentralDatabasePool();
  }
}

main().catch((err) => {
  console.error('❌ centralD8.test.ts failed:', err);
  process.exit(1);
});
