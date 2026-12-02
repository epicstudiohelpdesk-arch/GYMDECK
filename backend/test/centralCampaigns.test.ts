/**
 * GymDeck Central — Phase D5: Advertisement Studio Integration Tests
 *
 * Verifies:
 * - Separated DB roles (central_admin vs central_app_rw)
 * - Append-only immutability on central_campaign_lifecycle_events
 * - Unauthenticated & MFA-unverified rejection + Cache-Control: no-store
 * - Invalid CTA URL & malicious asset rejection
 * - GYMDECK_PROMOTIONAL consent eligibility & exclusion (never inferring GYM_OPERATIONAL)
 * - Campaign CRUD, valid/invalid lifecycle transitions, and audit logging
 * - Strict RBAC across all 5 Central roles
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
    console.log('⏭️ Skipping centralCampaigns.test.ts (CENTRAL_TEST_ADMIN_URL / CENTRAL_TEST_APP_URL not set)');
    return;
  }

  console.log('🧪 Running GymDeck Central Phase D5 Advertisement Studio Integration Tests...');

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
      | 'MARKETING_ADMIN',
    mfaVerified: boolean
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
    if (!adminUser) throw new Error('Failed to create adminUser');

    const [session] = await db
      .insert(centralSchema.centralAdminSessions)
      .values({
        adminUserId: adminUser.id,
        csrfTokenHash: `csrf-${email}-${Date.now()}`,
        mfaVerifiedAt: mfaVerified ? new Date() : null,
        expiresAt: new Date(Date.now() + 3600_000),
      })
      .returning();
    if (!session) throw new Error('Failed to create session');

    const token = signCentralAccessToken(
      {
        adminUserId: adminUser.id,
        email: adminUser.email,
        roleKey,
        sessionId: session.id,
      },
      process.env.CENTRAL_JWT_SECRET!,
      900
    );
    return { adminUser, session, token };
  };

  const superAdmin = await createAdminToken('super-d5@gymdeck.internal', 'SUPER_ADMIN', true);
  const mktAdmin = await createAdminToken('mkt-d5@gymdeck.internal', 'MARKETING_ADMIN', true);
  const custOps = await createAdminToken('ops-d5@gymdeck.internal', 'CUSTOMER_OPERATIONS', true);
  const engAdmin = await createAdminToken('eng-d5@gymdeck.internal', 'ENGINEERING_ADMIN', true);
  const analyst = await createAdminToken('analyst-d5@gymdeck.internal', 'ANALYST', true);
  const unverifiedSuper = await createAdminToken(
    'unverified-d5@gymdeck.internal',
    'SUPER_ADMIN',
    false
  );

  // Seed consent records to verify GYMDECK_PROMOTIONAL eligibility & exclusion
  const [owner] = await db
    .insert(centralSchema.centralOwnerAccounts)
    .values({
      externalOwnerId: 'OWN-D5-1',
      fullName: 'D5 Owner',
      email: 'd5-owner@example.com',
      accountStatus: 'ACTIVE',
    })
    .returning();
  const [gym] = await db
    .insert(centralSchema.centralGymRegistry)
    .values({
      externalGymId: 'GYM-D5-1',
      gymName: 'D5 Test Gym',
      status: 'ACTIVE',
    })
    .returning();
  const [member] = await db
    .insert(centralSchema.centralMemberDirectory)
    .values({
      gymRegistryId: gym!.id,
      externalMemberId: 'MEM-D5-1',
      displayName: 'D5 Member',
      membershipStatus: 'ACTIVE',
    })
    .returning();

  await db.insert(centralSchema.centralConsentRecords).values([
    {
      ownerAccountId: owner!.id,
      gymRegistryId: gym!.id,
      memberDirectoryId: member!.id,
      purpose: 'GYMDECK_PROMOTIONAL',
      status: 'GRANTED',
      collectionSource: 'MEMBER_APP',
      policyVersion: 'v2.1',
      recordingActor: 'TEST_SEED',
    },
    {
      ownerAccountId: owner!.id,
      gymRegistryId: gym!.id,
      memberDirectoryId: member!.id,
      purpose: 'GYM_OPERATIONAL',
      status: 'GRANTED',
      collectionSource: 'DESKTOP_ERP',
      policyVersion: 'v2.1',
      recordingActor: 'TEST_SEED',
    },
    {
      ownerAccountId: owner!.id,
      gymRegistryId: gym!.id,
      purpose: 'GYMDECK_PROMOTIONAL',
      status: 'UNKNOWN',
      collectionSource: 'LEGACY_SYNC',
      recordingActor: 'TEST_SEED',
    },
  ]);

  const app = express();
  app.use(express.json());
  app.use('/v1/central', centralRouter);
  app.use(errorHandler);

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address() as { port: number };
  const baseUrl = `http://127.0.0.1:${address.port}`;

  try {
    // 1. Unauthenticated & MFA-unverified rejection + no-store header
    const unauth = await httpJson(baseUrl, '/v1/central/campaigns/summary');
    assert.equal(unauth.status, 401);
    assert.equal(unauth.headers.get('cache-control'), 'no-store');

    const unverified = await httpJson(baseUrl, '/v1/central/campaigns/summary', {
      token: unverifiedSuper.token,
    });
    assert.equal(unverified.status, 403);

    // 2. Invalid CTA URL & malicious asset rejection
    const badCta = await httpJson(baseUrl, '/v1/central/campaigns', {
      method: 'POST',
      token: mktAdmin.token,
      body: {
        campaignKey: 'bad-cta-1',
        name: 'Bad CTA Campaign',
        headline: 'Click here',
        ctaTargetUrl: 'javascript:alert(1)',
        targeting: { applications: ['DESKTOP'], platforms: ['WINDOWS'] },
      },
    });
    assert.equal(badCta.status, 422);

    const badAsset = await httpJson(baseUrl, '/v1/central/campaigns', {
      method: 'POST',
      token: mktAdmin.token,
      body: {
        campaignKey: 'bad-asset-1',
        name: 'Bad Asset Campaign',
        headline: 'SVG XSS',
        assetMetadata: {
          fileName: 'evil.svg',
          storageKey: '../evil.svg',
          mimeType: 'image/svg+xml',
          sizeBytes: 1024,
        },
        targeting: { applications: ['DESKTOP'], platforms: ['WINDOWS'] },
      },
    });
    assert.equal(badAsset.status, 422);

    // 3. Reject GYM_OPERATIONAL consent purpose
    const badPurpose = await httpJson(baseUrl, '/v1/central/campaigns', {
      method: 'POST',
      token: mktAdmin.token,
      body: {
        campaignKey: 'bad-purpose-1',
        name: 'Bad Purpose Campaign',
        headline: 'Operational',
        consentPurpose: 'GYM_OPERATIONAL',
        targeting: { applications: ['DESKTOP'], platforms: ['WINDOWS'] },
      },
    });
    assert.equal(badPurpose.status, 422);

    // 4. MARKETING_ADMIN creates valid DRAFT campaign
    const created = await httpJson(baseUrl, '/v1/central/campaigns', {
      method: 'POST',
      token: mktAdmin.token,
      body: {
        campaignKey: 'd5-valid-campaign',
        name: 'Q4 Desktop Upgrade',
        headline: 'Upgrade to GymDeck 2.4',
        ctaLabel: 'Learn More',
        ctaTargetUrl: 'https://gymdeck.in/updates',
        assetMetadata: {
          fileName: 'banner.png',
          storageKey: 'campaigns/d5/banner.png',
          mimeType: 'image/png',
          sizeBytes: 24576,
          width: 1200,
          height: 628,
        },
        targeting: {
          applications: ['DESKTOP'],
          platforms: ['WINDOWS', 'MACOS'],
          minAppVersion: '2.0.0',
          releaseTrack: 'STABLE',
        },
      },
    });
    assert.equal(created.status, 201);
    const campaignId = created.body.data.id as string;
    assert.equal(created.body.data.status, 'DRAFT');
    assert.equal(created.body.data.consentEligibility.grantedCount, 1);
    assert.equal(created.body.data.consentEligibility.excludedCount, 1);

    // 5. Invalid transition: DRAFT -> PUBLISHED directly must fail (409)
    const invalidTransition = await httpJson(
      baseUrl,
      `/v1/central/campaigns/${campaignId}/publish`,
      { method: 'POST', token: superAdmin.token, body: {} }
    );
    assert.equal(invalidTransition.status, 409);

    // 6. MARKETING_ADMIN submits for review -> PENDING_REVIEW
    const submitted = await httpJson(baseUrl, `/v1/central/campaigns/${campaignId}/submit`, {
      method: 'POST',
      token: mktAdmin.token,
      body: { note: 'Ready for review' },
    });
    assert.equal(submitted.status, 200);
    assert.equal(submitted.body.data.status, 'PENDING_REVIEW');

    // 7. MARKETING_ADMIN cannot approve (403)
    const mktApprove = await httpJson(baseUrl, `/v1/central/campaigns/${campaignId}/approve`, {
      method: 'POST',
      token: mktAdmin.token,
      body: {},
    });
    assert.equal(mktApprove.status, 403);

    // 8. CUSTOMER_OPERATIONS & ENGINEERING_ADMIN are read-only (403 on create/approve)
    const opsCreate = await httpJson(baseUrl, '/v1/central/campaigns', {
      method: 'POST',
      token: custOps.token,
      body: {
        campaignKey: 'ops-nope',
        name: 'Nope',
        headline: 'Nope',
        targeting: { applications: ['DESKTOP'], platforms: ['WINDOWS'] },
      },
    });
    assert.equal(opsCreate.status, 403);

    const engRead = await httpJson(baseUrl, `/v1/central/campaigns/${campaignId}`, {
      token: engAdmin.token,
    });
    assert.equal(engRead.status, 200);

    // 9. ANALYST gets summary (200) but is denied campaign registry/detail (403)
    const analystSummary = await httpJson(baseUrl, '/v1/central/campaigns/summary', {
      token: analyst.token,
    });
    assert.equal(analystSummary.status, 200);
    assert.equal(analystSummary.body.data.totalCampaigns, 1);

    const analystList = await httpJson(baseUrl, '/v1/central/campaigns', {
      token: analyst.token,
    });
    assert.equal(analystList.status, 403);

    // 10. SUPER_ADMIN approves -> schedules -> publishes -> pauses -> archives
    const approved = await httpJson(baseUrl, `/v1/central/campaigns/${campaignId}/approve`, {
      method: 'POST',
      token: superAdmin.token,
      body: { note: 'Approved by Super Admin' },
    });
    assert.equal(approved.status, 200);
    assert.equal(approved.body.data.status, 'APPROVED');

    const published = await httpJson(baseUrl, `/v1/central/campaigns/${campaignId}/publish`, {
      method: 'POST',
      token: superAdmin.token,
      body: { note: 'Published in Central' },
    });
    assert.equal(published.status, 200);
    assert.equal(published.body.data.status, 'PUBLISHED');

    const paused = await httpJson(baseUrl, `/v1/central/campaigns/${campaignId}/pause`, {
      method: 'POST',
      token: mktAdmin.token,
      body: { note: 'Paused by Marketing' },
    });
    assert.equal(paused.status, 200);
    assert.equal(paused.body.data.status, 'PAUSED');

    const archived = await httpJson(baseUrl, `/v1/central/campaigns/${campaignId}/archive`, {
      method: 'POST',
      token: superAdmin.token,
      body: { note: 'Archived' },
    });
    assert.equal(archived.status, 200);
    assert.equal(archived.body.data.status, 'ARCHIVED');

    // 11. Append-only immutability on central_campaign_lifecycle_events
    const appPool = new Pool({ connectionString: CENTRAL_APP_URL });
    await assert.rejects(
      async () => {
        await appPool.query('DELETE FROM central_campaign_lifecycle_events WHERE campaign_id = $1', [
          campaignId,
        ]);
      },
      /permission denied/i,
      'central_app_rw must not be able to delete lifecycle events'
    );
    await appPool.end();

    // 12. Verify audit logs recorded
    const adminPool = new Pool({ connectionString: CENTRAL_ADMIN_URL });
    const auditRes = await adminPool.query(
      `SELECT action FROM central_audit_logs WHERE resource_id = $1 ORDER BY created_at ASC`,
      [campaignId]
    );
    const actions = auditRes.rows.map((r) => r.action);
    assert.ok(actions.includes('CENTRAL_CAMPAIGN_CREATED'));
    assert.ok(actions.includes('CENTRAL_CAMPAIGN_PENDING_REVIEW'));
    assert.ok(actions.includes('CENTRAL_CAMPAIGN_APPROVED'));
    assert.ok(actions.includes('CENTRAL_CAMPAIGN_PUBLISHED'));
    assert.ok(actions.includes('CENTRAL_CAMPAIGN_PAUSED'));
    assert.ok(actions.includes('CENTRAL_CAMPAIGN_ARCHIVED'));
    await adminPool.end();

    console.log('✅ All Phase D5 Advertisement Studio Integration Tests passed!');
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await closeCentralDatabasePool();
  }
}

main().catch((err) => {
  console.error('❌ centralCampaigns.test.ts failed:', err);
  process.exit(1);
});
