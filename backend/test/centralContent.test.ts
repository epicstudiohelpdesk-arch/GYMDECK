/**
 * GymDeck Central — Phase D7: Content Management Integration Tests
 */

import assert from 'node:assert/strict';
import http from 'node:http';
import express from 'express';
import { Pool } from 'pg';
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
    console.log('⏭️ Skipping centralContent.test.ts (CENTRAL_TEST_ADMIN_URL / CENTRAL_TEST_APP_URL not set)');
    return;
  }

  console.log('🧪 Running GymDeck Central Phase D7 Content Management Integration Tests...');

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
    return { adminUser: adminUser!, token };
  };

  const superAdmin = await createAdminToken('super-d7@gymdeck.internal', 'SUPER_ADMIN');
  const mktAdmin = await createAdminToken('mkt-d7@gymdeck.internal', 'MARKETING_ADMIN');
  const custOps = await createAdminToken('ops-d7@gymdeck.internal', 'CUSTOMER_OPERATIONS');
  const engAdmin = await createAdminToken('eng-d7@gymdeck.internal', 'ENGINEERING_ADMIN');
  const analyst = await createAdminToken('analyst-d7@gymdeck.internal', 'ANALYST');

  const app = express();
  app.use(express.json());
  app.use('/v1/central', centralRouter);
  app.use(errorHandler);

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address() as { port: number };
  const baseUrl = `http://127.0.0.1:${address.port}`;

  try {
    // 1. Unsafe HTML/script rejection
    const xssRes = await httpJson(baseUrl, '/v1/central/content', {
      method: 'POST',
      token: mktAdmin.token,
      body: {
        contentKey: 'xss-test',
        title: 'Bad Content',
        category: 'ANNOUNCEMENT',
        bodyBlocks: [{ type: 'paragraph', text: '<script>alert(1)</script>' }],
        targetApplications: ['DESKTOP'],
        targetPlatforms: ['WINDOWS'],
      },
    });
    assert.equal(xssRes.status, 422);

    // 2. Create content in DRAFT (version 1)
    const created = await httpJson(baseUrl, '/v1/central/content', {
      method: 'POST',
      token: engAdmin.token,
      body: {
        contentKey: 'maint-dec-2026',
        title: 'Scheduled Maintenance Window',
        summary: 'Cloud sync maintenance on Sunday 02:00 IST.',
        category: 'MAINTENANCE_NOTICE',
        locale: 'en-IN',
        bodyBlocks: [{ type: 'paragraph', text: 'Offline gym operations remain unaffected.' }],
        targetApplications: ['DESKTOP'],
        targetPlatforms: ['WINDOWS', 'MACOS'],
      },
    });
    assert.equal(created.status, 201);
    const contentId = created.body.data.id as string;
    assert.equal(created.body.data.currentVersion, 1);

    // 3. Update content -> creates version 2
    const updated = await httpJson(baseUrl, `/v1/central/content/${contentId}`, {
      method: 'PATCH',
      token: custOps.token,
      body: { title: 'Scheduled Maintenance Window (Updated)' },
    });
    assert.equal(updated.status, 200);
    assert.equal(updated.body.data.currentVersion, 2);
    assert.equal(updated.body.data.versions.length, 2);

    // 4. Submit -> PENDING_REVIEW; MARKETING_ADMIN cannot approve (403)
    const submitted = await httpJson(baseUrl, `/v1/central/content/${contentId}/submit`, {
      method: 'POST',
      token: mktAdmin.token,
      body: {},
    });
    assert.equal(submitted.status, 200);
    assert.equal(submitted.body.data.status, 'PENDING_REVIEW');

    const mktApprove = await httpJson(baseUrl, `/v1/central/content/${contentId}/approve`, {
      method: 'POST',
      token: mktAdmin.token,
      body: {},
    });
    assert.equal(mktApprove.status, 403);

    // 5. ANALYST gets summary (200) but is denied registry (403)
    const analystSum = await httpJson(baseUrl, '/v1/central/content/summary', {
      token: analyst.token,
    });
    assert.equal(analystSum.status, 200);
    assert.equal(analystSum.body.data.totalItems, 1);

    const analystList = await httpJson(baseUrl, '/v1/central/content', {
      token: analyst.token,
    });
    assert.equal(analystList.status, 403);

    // 6. SUPER_ADMIN approves -> schedules -> publishes -> archives
    const approved = await httpJson(baseUrl, `/v1/central/content/${contentId}/approve`, {
      method: 'POST',
      token: superAdmin.token,
      body: { note: 'Approved' },
    });
    assert.equal(approved.status, 200);
    assert.equal(approved.body.data.status, 'APPROVED');

    const published = await httpJson(baseUrl, `/v1/central/content/${contentId}/publish`, {
      method: 'POST',
      token: superAdmin.token,
      body: { note: 'Published' },
    });
    assert.equal(published.status, 200);
    assert.equal(published.body.data.status, 'PUBLISHED');

    // 7. Locale filter
    const localeFiltered = await httpJson(baseUrl, '/v1/central/content?locale=en-IN', {
      token: superAdmin.token,
    });
    assert.equal(localeFiltered.status, 200);
    assert.equal(localeFiltered.body.data.items.length, 1);

    // 8. Append-only immutability on central_content_versions
    const appPool = new Pool({ connectionString: CENTRAL_APP_URL });
    await assert.rejects(
      async () => {
        await appPool.query('DELETE FROM central_content_versions WHERE content_item_id = $1', [
          contentId,
        ]);
      },
      /permission denied/i,
      'central_app_rw must not be able to delete content versions'
    );
    await appPool.end();

    console.log('✅ All Phase D7 Content Management Integration Tests passed!');
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await closeCentralDatabasePool();
  }
}

main().catch((err) => {
  console.error('❌ centralContent.test.ts failed:', err);
  process.exit(1);
});
