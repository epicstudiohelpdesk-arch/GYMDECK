/**
 * GymDeck Central — Phase D9.1: Verification Closure & Protocol Finalization Tests
 *
 * Verifies:
 * 1. RFC 8785 JCS canonical manifest serialization & Ed25519 test vectors
 * 2. Concurrent final SUPER_ADMIN demotion/suspension protection (pg_advisory_xact_lock)
 * 3. Content security adversarial inputs across all 5 block types
 * 4. Append-only UPDATE + DELETE rejection for central_app_rw across all 6 audit/lifecycle tables
 */

import assert from 'node:assert/strict';
import * as crypto from 'node:crypto';
import http from 'node:http';
import express from 'express';
import { Pool } from 'pg';
import { resetCentralConfigCache } from '../shared/central-config';
import { closeCentralDatabasePool, getCentralDatabase } from '../shared/central-database';
import { runCentralMigrations } from '../shared/central-database/migrate';
import * as centralSchema from '../shared/central-database/schema';
import { signCentralAccessToken } from '../shared/central-security';
import {
  canonicalizeJsonJcs,
  signEd25519Manifest,
  SignedDistributionManifestPayload,
  verifyEd25519ManifestSignature,
} from '../services/central';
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
  return { status: res.status, body: json };
}

async function main() {
  if (!CENTRAL_ADMIN_URL || !CENTRAL_APP_URL) {
    console.log('⏭️ Skipping centralD91.test.ts (CENTRAL_TEST_ADMIN_URL / CENTRAL_TEST_APP_URL not set)');
    return;
  }

  console.log('🧪 Running GymDeck Central Phase D9.1 Verification Closure Tests...');

  // 1. RFC 8785 JCS Canonicalization & Ed25519 Test Vectors
  const kp = crypto.generateKeyPairSync('ed25519', {
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  });

  const vectors: SignedDistributionManifestPayload[] = [
    {
      schemaVersion: 2,
      algorithm: 'Ed25519',
      kid: 'vec-k1',
      manifestVersion: 1,
      issuedAt: '2026-12-02T00:00:00.000Z',
      validUntil: '2026-12-02T00:15:00.000Z',
      environment: 'PRODUCTION',
      applicationKey: 'DESKTOP',
      platform: 'WINDOWS',
      appVersion: '2.4.0',
      releaseTrack: null,
      campaigns: [],
    },
    {
      schemaVersion: 2,
      algorithm: 'Ed25519',
      kid: 'vec-k1',
      manifestVersion: 42,
      issuedAt: '2026-12-02T00:00:00.000Z',
      validUntil: '2026-12-02T00:15:00.000Z',
      environment: 'TEST',
      applicationKey: 'MEMBER_MOBILE',
      platform: 'ANDROID',
      appVersion: '1.9.0',
      releaseTrack: 'BETA',
      campaigns: [
        {
          distributionId: '00000000-0000-4000-8000-000000000001',
          campaignId: '00000000-0000-4000-8000-000000000002',
          campaignKey: 'unicode-promo',
          priority: 10,
          consentPurpose: 'GYMDECK_PROMOTIONAL',
          creative: {
            id: '00000000-0000-4000-8000-000000000003',
            headline: 'GymDeck भारत 🏋️',
            bodyCopy: null,
            ctaLabel: 'Explore',
            ctaTargetUrl: 'https://gymdeck.in/explore',
            mediaUrl: null,
          },
        },
      ],
    },
  ];

  for (const vec of vectors) {
    const canonical = canonicalizeJsonJcs(vec);
    assert.ok(canonical.startsWith('{"algorithm":"Ed25519","appVersion":'));
    const env = signEd25519Manifest(vec, kp.privateKey);
    assert.equal(verifyEd25519ManifestSignature(env, kp.publicKey), true);
    const tampered = structuredClone(env);
    tampered.payload.manifestVersion += 1;
    assert.equal(verifyEd25519ManifestSignature(tampered, kp.publicKey), false);
  }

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

  const createSuper = async (email: string) => {
    const [u] = await db
      .insert(centralSchema.centralAdminUsers)
      .values({
        email,
        fullName: 'Super Admin',
        passwordHash,
        roleKey: 'SUPER_ADMIN',
        mfaEnabled: true,
        status: 'ACTIVE',
      })
      .returning();
    const [s] = await db
      .insert(centralSchema.centralAdminSessions)
      .values({
        adminUserId: u!.id,
        csrfTokenHash: `csrf-${email}-${Date.now()}`,
        mfaVerifiedAt: new Date(),
        expiresAt: new Date(Date.now() + 3600_000),
      })
      .returning();
    const token = signCentralAccessToken(
      { adminUserId: u!.id, email: u!.email, roleKey: 'SUPER_ADMIN', sessionId: s!.id },
      process.env.CENTRAL_JWT_SECRET!,
      900
    );
    return { u: u!, token };
  };

  const super1 = await createSuper('super1-d91@gymdeck.internal');
  const super2 = await createSuper('super2-d91@gymdeck.internal');

  const app = express();
  app.use(express.json());
  app.use('/v1/central', centralRouter);
  app.use(errorHandler);

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address() as { port: number };
  const baseUrl = `http://127.0.0.1:${address.port}`;

  try {
    // 2. Concurrent final SUPER_ADMIN protection:
    // super1 suspends super2 AND super2 suspends super1 simultaneously.
    // Advisory lock ensures one succeeds (200) and the other is rejected (409).
    const [r1, r2] = await Promise.all([
      httpJson(baseUrl, `/v1/central/company/admins/${super2.u.id}/suspend`, {
        method: 'POST',
        token: super1.token,
      }),
      httpJson(baseUrl, `/v1/central/company/admins/${super1.u.id}/suspend`, {
        method: 'POST',
        token: super2.token,
      }),
    ]);
    const statuses = [r1.status, r2.status].sort();
    assert.deepEqual(statuses, [200, 409]);

    const activeToken = r1.status === 200 ? super1.token : super2.token;

    // 3. Content Security Adversarial Inputs across all 5 block types
    const adversarialPayloads = [
      [{ type: 'heading', text: '<script>alert(1)</script>' }],
      [{ type: 'paragraph', text: '<iframe src="https://evil.test"></iframe>' }],
      [{ type: 'bullet_list', items: ['ok', '<img src=x onerror=alert(1)>'] }],
      [{ type: 'callout', text: 'javascript:alert(1)' }],
      [{ type: 'link', text: 'Click', url: 'data:text/html,<script>alert(1)</script>' }],
    ];
    for (let i = 0; i < adversarialPayloads.length; i += 1) {
      const res = await httpJson(baseUrl, '/v1/central/content', {
        method: 'POST',
        token: activeToken,
        body: {
          contentKey: `adv-${i}`,
          title: `Adversarial ${i}`,
          category: 'ANNOUNCEMENT',
          bodyBlocks: adversarialPayloads[i],
          targetApplications: ['DESKTOP'],
          targetPlatforms: ['WINDOWS'],
        },
      });
      assert.equal(res.status, 422);
    }

    // 4. Append-only UPDATE & DELETE rejection for central_app_rw
    const appPool = new Pool({ connectionString: CENTRAL_APP_URL });
    const appendOnlyTables = [
      'central_audit_logs',
      'central_consent_events',
      'central_campaign_lifecycle_events',
      'central_distribution_lifecycle_events',
      'central_content_versions',
      'central_content_lifecycle_events',
    ];
    for (const tbl of appendOnlyTables) {
      await assert.rejects(
        async () => appPool.query(`DELETE FROM ${tbl}`),
        /permission denied/i,
        `${tbl} must reject DELETE from central_app_rw`
      );
      await assert.rejects(
        async () => appPool.query(`UPDATE ${tbl} SET id = id`),
        /permission denied/i,
        `${tbl} must reject UPDATE from central_app_rw`
      );
    }
    await appPool.end();

    console.log('✅ All Phase D9.1 Verification Closure Tests passed!');
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await closeCentralDatabasePool();
  }
}

main().catch((err) => {
  console.error('❌ centralD91.test.ts failed:', err);
  process.exit(1);
});
