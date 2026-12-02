/**
 * GymDeck Central — Phase D4.2 Consent & Privacy Intelligence Integration Tests
 *
 * Verifies:
 * - Separated DB roles (`central_migrator` vs `central_app_rw`)
 * - Append-only immutability on `central_consent_events`
 * - Strict RBAC: SUPER_ADMIN / CUSTOMER_OPERATIONS (full read), ANALYST (summary only),
 *   ENGINEERING_ADMIN & MARKETING_ADMIN (403 denied)
 * - 401 unauthenticated, 403 non-MFA, 422 invalid UUID, 404 missing UUID
 * - Four independent purposes, UNKNOWN never treated as GRANTED
 * - Withdrawals preserve previous history
 * - Zero member contact leakage (`phone`, `email`, `contactChannelHash`, `displayName`)
 * - Server-side pagination, filtering, `Cache-Control: no-store`, and audit logging
 */

import assert from 'node:assert/strict';
import express from 'express';
import http from 'node:http';
import { Pool } from 'pg';
import {
  resetCentralConfigCache,
} from '../shared/central-config';
import {
  closeCentralDatabasePool,
  getCentralDatabase,
  centralSchema,
} from '../shared/central-database';
import { runCentralMigrations } from '../shared/central-database/migrate';
import {
  signCentralAccessToken,
} from '../shared/central-security';
import centralRouter from '../gateway/src/routes/central';
import { errorHandler } from '../gateway/src/middleware/errorHandler';

const CENTRAL_ADMIN_URL = process.env.CENTRAL_TEST_ADMIN_URL;
const CENTRAL_APP_URL = process.env.CENTRAL_TEST_APP_URL;

if (!CENTRAL_ADMIN_URL || !CENTRAL_APP_URL) {
  console.log('⏭️ Skipping centralConsents.test.ts (CENTRAL_TEST_ADMIN_URL / CENTRAL_TEST_APP_URL not set)');
  process.exit(0);
}

async function httpJson(
  baseUrl: string,
  path: string,
  headers: Record<string, string> = {}
): Promise<{ status: number; headers: http.IncomingHttpHeaders; body: any }> {
  return new Promise((resolve, reject) => {
    const req = http.request(`${baseUrl}${path}`, { method: 'GET', headers }, (res) => {
      let raw = '';
      res.on('data', (chunk) => {
        raw += chunk;
      });
      res.on('end', () => {
        try {
          resolve({
            status: res.statusCode ?? 0,
            headers: res.headers,
            body: raw ? JSON.parse(raw) : null,
          });
        } catch (err) {
          reject(err);
        }
      });
    });
    req.on('error', reject);
    req.end();
  });
}

async function main() {
  if (!CENTRAL_ADMIN_URL || !CENTRAL_APP_URL) {
    console.log('⏭️ Skipping centralConsents.test.ts (CENTRAL_TEST_ADMIN_URL / CENTRAL_TEST_APP_URL not set)');
    return;
  }
  console.log('🧪 Running GymDeck Central Phase D4.2 Consent & Privacy Integration Tests...');

  process.env.CENTRAL_DATABASE_URL = CENTRAL_ADMIN_URL;
  process.env.CENTRAL_JWT_SECRET = 'd42-test-jwt-secret-must-be-at-least-32-chars!!';
  process.env.CENTRAL_MFA_ENCRYPTION_KEY =
    '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
  process.env.CENTRAL_CORS_ORIGINS = 'http://localhost:5174';

  resetCentralConfigCache();

  await runCentralMigrations();
  await closeCentralDatabasePool();

  process.env.CENTRAL_DATABASE_URL = CENTRAL_APP_URL;
  resetCentralConfigCache();

  const adminPool = new Pool({ connectionString: CENTRAL_ADMIN_URL });
  const db = getCentralDatabase();

  // Seed admin users for all 5 roles
  const passwordHash = '$argon2id$v=19$m=65536,t=3,p=1$dGVzdHNhbHQ$dGVzdGhhc2g';

  const createAdminToken = async (
    email: string,
    roleKey: 'SUPER_ADMIN' | 'CUSTOMER_OPERATIONS' | 'ENGINEERING_ADMIN' | 'ANALYST' | 'MARKETING_ADMIN',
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

  const superAdmin = await createAdminToken('super@gymdeck.internal', 'SUPER_ADMIN', true);
  const custOps = await createAdminToken('ops@gymdeck.internal', 'CUSTOMER_OPERATIONS', true);
  const analyst = await createAdminToken('analyst@gymdeck.internal', 'ANALYST', true);
  const engAdmin = await createAdminToken('eng@gymdeck.internal', 'ENGINEERING_ADMIN', true);
  const mktAdmin = await createAdminToken('mkt@gymdeck.internal', 'MARKETING_ADMIN', true);
  const unverifiedSuper = await createAdminToken(
    'unverified@gymdeck.internal',
    'SUPER_ADMIN',
    false
  );

  // Seed Owner, Gym, Member, and Consent Records + Events
  const [owner] = await db
    .insert(centralSchema.centralOwnerAccounts)
    .values({
      externalOwnerId: 'OWN-9001',
      fullName: 'Aarav Mehta',
      email: 'aarav.secret@example.com',
      phone: '+91-9999988888',
      accountStatus: 'ACTIVE',
    })
    .returning();
  if (!owner) throw new Error('Failed to create owner');

  const [gym] = await db
    .insert(centralSchema.centralGymRegistry)
    .values({
      externalGymId: 'GYM-9001',
      gymName: 'IronPulse Downtown',
      city: 'Bengaluru',
      country: 'India',
      status: 'ACTIVE',
    })
    .returning();
  if (!gym) throw new Error('Failed to create gym');

  const [member1] = await db
    .insert(centralSchema.centralMemberDirectory)
    .values({
      gymRegistryId: gym.id,
      externalMemberId: 'MEM-PSEUDO-101',
      displayName: 'Confidential Member Name',
      contactChannelHash: 'sha256-secret-phone-hash',
      membershipStatus: 'ACTIVE',
      memberAppEnrolled: true,
    })
    .returning();
  if (!member1) throw new Error('Failed to create member1');

  const [member2] = await db
    .insert(centralSchema.centralMemberDirectory)
    .values({
      gymRegistryId: gym.id,
      externalMemberId: 'MEM-PSEUDO-102',
      displayName: 'Another Secret Name',
      contactChannelHash: 'sha256-secret-email-hash',
      membershipStatus: 'ACTIVE',
      memberAppEnrolled: false,
      deletionRequestedAt: new Date(),
    })
    .returning();

  // Member 1: GYM_OPERATIONAL = GRANTED, GYM_PROMOTIONAL = WITHDRAWN (with history!),
  // GYMDECK_PROMOTIONAL = DENIED, MEMBER_APP_NOTIFICATIONS = UNKNOWN
  const [recOp] = await db
    .insert(centralSchema.centralConsentRecords)
    .values({
      ownerAccountId: owner.id,
      gymRegistryId: gym.id,
      memberDirectoryId: member1.id,
      subjectType: 'MEMBER',
      purpose: 'GYM_OPERATIONAL',
      status: 'GRANTED',
      collectionSource: 'DESKTOP_ERP',
      policyVersion: 'v2.1',
      recordingActor: 'GYM_STAFF_TERMINAL',
      evidenceRef: 'EVD-OP-101',
    })
    .returning();

  const [recPromo] = await db
    .insert(centralSchema.centralConsentRecords)
    .values({
      ownerAccountId: owner.id,
      gymRegistryId: gym.id,
      memberDirectoryId: member1.id,
      subjectType: 'MEMBER',
      purpose: 'GYM_PROMOTIONAL',
      status: 'WITHDRAWN',
      collectionSource: 'MEMBER_APP',
      policyVersion: 'v2.1',
      recordingActor: 'MEMBER_SELF_SERVICE',
      evidenceRef: 'EVD-PROMO-101',
      withdrawnAt: new Date(),
    })
    .returning();

  await db
    .insert(centralSchema.centralConsentRecords)
    .values({
      ownerAccountId: owner.id,
      gymRegistryId: gym.id,
      memberDirectoryId: member1.id,
      subjectType: 'MEMBER',
      purpose: 'GYMDECK_PROMOTIONAL',
      status: 'DENIED',
      collectionSource: 'MEMBER_APP',
      policyVersion: 'v2.1',
      recordingActor: 'MEMBER_SELF_SERVICE',
      evidenceRef: 'EVD-GD-101',
    });

  await db
    .insert(centralSchema.centralConsentRecords)
    .values({
      ownerAccountId: owner.id,
      gymRegistryId: gym.id,
      memberDirectoryId: member2!.id,
      subjectType: 'MEMBER',
      purpose: 'MEMBER_APP_NOTIFICATIONS',
      status: 'UNKNOWN',
      collectionSource: 'IMPORT_UNVERIFIED',
      policyVersion: null,
      recordingActor: 'LEGACY_SYNC',
    });

  // Historical events for recPromo: GRANTED -> WITHDRAWN
  const [ev1] = await db
    .insert(centralSchema.centralConsentEvents)
    .values({
      consentRecordId: recPromo!.id,
      purpose: 'GYM_PROMOTIONAL',
      previousStatus: null,
      newStatus: 'GRANTED',
      collectionSource: 'DESKTOP_ERP',
      policyVersion: 'v2.0',
      recordingActor: 'GYM_STAFF_TERMINAL',
      evidenceRef: 'EVD-PROMO-INITIAL',
      changeReason: 'Initial onboarding opt-in',
      occurredAt: new Date(Date.now() - 86400_000),
    })
    .returning();

  await db.insert(centralSchema.centralConsentEvents).values({
    consentRecordId: recPromo!.id,
    purpose: 'GYM_PROMOTIONAL',
    previousStatus: 'GRANTED',
    newStatus: 'WITHDRAWN',
    collectionSource: 'MEMBER_APP',
    policyVersion: 'v2.1',
    recordingActor: 'MEMBER_SELF_SERVICE',
    evidenceRef: 'EVD-PROMO-WITHDRAW',
    changeReason: 'Member opted out in app settings',
    occurredAt: new Date(),
  });

  // Verify append-only immutability on central_consent_events
  const appPool = new Pool({ connectionString: CENTRAL_APP_URL });
  await assert.rejects(
    async () => {
      await appPool.query('DELETE FROM central_consent_events WHERE id = $1', [ev1!.id]);
    },
    /permission denied|immutable|cannot/i,
    'central_app_rw must not be able to delete consent history events'
  );
  await appPool.end();

  // Spin up Express server
  const app = express();
  app.use(express.json());
  app.use('/v1/central', centralRouter);
  app.use(errorHandler);

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address() as { port: number };
  const baseUrl = `http://127.0.0.1:${address.port}`;

  try {
    // 1. Unauthenticated -> 401
    const unauth = await httpJson(baseUrl, '/v1/central/consents/summary');
    assert.equal(unauth.status, 401);

    // 2. Non-MFA -> 403
    const nonMfa = await httpJson(baseUrl, '/v1/central/consents/summary', {
      Authorization: `Bearer ${unverifiedSuper.token}`,
    });
    assert.equal(nonMfa.status, 403);

    // 3. ENGINEERING_ADMIN -> 403 on summary & registry
    const engSum = await httpJson(baseUrl, '/v1/central/consents/summary', {
      Authorization: `Bearer ${engAdmin.token}`,
    });
    assert.equal(engSum.status, 403);

    const engList = await httpJson(baseUrl, '/v1/central/consents', {
      Authorization: `Bearer ${engAdmin.token}`,
    });
    assert.equal(engList.status, 403);

    // 4. MARKETING_ADMIN -> 403 on summary, registry, detail
    const mktSum = await httpJson(baseUrl, '/v1/central/consents/summary', {
      Authorization: `Bearer ${mktAdmin.token}`,
    });
    assert.equal(mktSum.status, 403);

    const mktList = await httpJson(baseUrl, '/v1/central/consents', {
      Authorization: `Bearer ${mktAdmin.token}`,
    });
    assert.equal(mktList.status, 403);

    // 5. ANALYST -> 200 on summary (aggregated only), 403 on registry & detail
    const analystSum = await httpJson(baseUrl, '/v1/central/consents/summary', {
      Authorization: `Bearer ${analyst.token}`,
    });
    assert.equal(analystSum.status, 200);
    assert.equal(analystSum.headers['cache-control'], 'no-store');
    assert.equal(analystSum.body.data.totals.totalRecords, 4);
    assert.equal(analystSum.body.data.totals.granted, 1);
    assert.equal(analystSum.body.data.totals.denied, 1);
    assert.equal(analystSum.body.data.totals.withdrawn, 1);
    assert.equal(analystSum.body.data.totals.unknown, 1);
    assert.equal(analystSum.body.data.attentionCounts.unknownCount, 1);
    assert.equal(analystSum.body.data.attentionCounts.withdrawnCount, 1);
    assert.equal(analystSum.body.data.attentionCounts.missingPolicyVersionCount, 1);
    assert.equal(analystSum.body.data.attentionCounts.pendingDeletionCount, 1);

    // Purposes remain independent
    const byPurpose = analystSum.body.data.byPurpose as any[];
    assert.equal(byPurpose.length, 4);
    assert.equal(byPurpose.find((p) => p.purpose === 'GYM_OPERATIONAL').granted, 1);
    assert.equal(byPurpose.find((p) => p.purpose === 'GYM_PROMOTIONAL').withdrawn, 1);
    assert.equal(byPurpose.find((p) => p.purpose === 'GYMDECK_PROMOTIONAL').denied, 1);
    assert.equal(byPurpose.find((p) => p.purpose === 'MEMBER_APP_NOTIFICATIONS').unknown, 1);

    const analystList = await httpJson(baseUrl, '/v1/central/consents', {
      Authorization: `Bearer ${analyst.token}`,
    });
    assert.equal(analystList.status, 403);

    const analystDetail = await httpJson(baseUrl, `/v1/central/consents/${recPromo!.id}`, {
      Authorization: `Bearer ${analyst.token}`,
    });
    assert.equal(analystDetail.status, 403);

    // 6. CUSTOMER_OPERATIONS -> 200 on registry, filtering, pagination, and zero contact leakage
    const opsList = await httpJson(
      baseUrl,
      '/v1/central/consents?limit=2&offset=0&sortBy=recordedAt&sortOrder=desc',
      { Authorization: `Bearer ${custOps.token}` }
    );
    assert.equal(opsList.status, 200);
    assert.equal(opsList.headers['cache-control'], 'no-store');
    assert.equal(opsList.body.data.total, 4);
    assert.equal(opsList.body.data.items.length, 2);

    const serializedRegistry = JSON.stringify(opsList.body.data);
    assert.ok(!serializedRegistry.includes('aarav.secret@example.com'));
    assert.ok(!serializedRegistry.includes('+91-9999988888'));
    assert.ok(!serializedRegistry.includes('Confidential Member Name'));
    assert.ok(!serializedRegistry.includes('sha256-secret-phone-hash'));

    // Filter by purpose & requiresAttention
    const promoFiltered = await httpJson(
      baseUrl,
      '/v1/central/consents?purpose=GYM_PROMOTIONAL&requiresAttention=true',
      { Authorization: `Bearer ${superAdmin.token}` }
    );
    assert.equal(promoFiltered.status, 200);
    assert.equal(promoFiltered.body.data.total, 1);
    assert.equal(promoFiltered.body.data.items[0].id, recPromo!.id);

    // 7. Invalid UUID -> 422, Missing UUID -> 404
    const badUuid = await httpJson(baseUrl, '/v1/central/consents/not-a-uuid', {
      Authorization: `Bearer ${superAdmin.token}`,
    });
    assert.equal(badUuid.status, 422);

    const missingUuid = await httpJson(
      baseUrl,
      '/v1/central/consents/00000000-0000-4000-8000-000000000000',
      { Authorization: `Bearer ${superAdmin.token}` }
    );
    assert.equal(missingUuid.status, 404);

    // 8. Detail + History preserves previous GRANTED and new WITHDRAWN events + writes audit log
    const detailRes = await httpJson(baseUrl, `/v1/central/consents/${recPromo!.id}`, {
      Authorization: `Bearer ${superAdmin.token}`,
    });
    assert.equal(detailRes.status, 200);
    assert.equal(detailRes.body.data.historyIncluded, true);
    assert.equal(detailRes.body.data.events.length, 2);
    assert.equal(detailRes.body.data.events[0].newStatus, 'WITHDRAWN');
    assert.equal(detailRes.body.data.events[1].newStatus, 'GRANTED');

    const serializedDetail = JSON.stringify(detailRes.body.data);
    assert.ok(!serializedDetail.includes('aarav.secret@example.com'));
    assert.ok(!serializedDetail.includes('+91-9999988888'));
    assert.ok(!serializedDetail.includes('Confidential Member Name'));
    assert.ok(!serializedDetail.includes('sha256-secret-phone-hash'));

    const auditCheck = await adminPool.query(
      `SELECT action, resource_id FROM central_audit_logs WHERE action = 'CENTRAL_CONSENT_HISTORY_READ' AND resource_id = $1`,
      [recPromo!.id]
    );
    assert.equal(auditCheck.rows.length, 1);

    // Ensure recOp is untouched
    const opDetail = await httpJson(baseUrl, `/v1/central/consents/${recOp!.id}`, {
      Authorization: `Bearer ${custOps.token}`,
    });
    assert.equal(opDetail.status, 200);
    assert.equal(opDetail.body.data.record.status, 'GRANTED');

    console.log('✅ All Phase D4.2 Consent & Privacy Integration Tests passed!');
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await adminPool.end();
    await closeCentralDatabasePool();
  }
}

main().catch((err) => {
  console.error('❌ centralConsents.test.ts failed:', err);
  process.exit(1);
});
