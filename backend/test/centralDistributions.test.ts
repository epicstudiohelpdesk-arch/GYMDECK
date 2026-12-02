/**
 * GymDeck Central — Phase D6: Distribution Centre & Secure Delivery Integration Tests
 */

import assert from 'node:assert/strict';
import * as crypto from 'node:crypto';
import http from 'node:http';
import express from 'express';
import { Pool } from 'pg';
import { eq } from 'drizzle-orm';
import { resetCentralConfigCache } from '../shared/central-config';
import { closeCentralDatabasePool, getCentralDatabase } from '../shared/central-database';
import { runCentralMigrations } from '../shared/central-database/migrate';
import * as centralSchema from '../shared/central-database/schema';
import { signCentralAccessToken } from '../shared/central-security';
import {
  buildInstallationAuthSigningString,
  enrollInstallationCredential,
  revokeInstallationCredential,
  verifyEd25519ManifestSignature,
  verifyManifestWithKeyRegistry,
} from '../services/central';
import { errorHandler } from '../gateway/src/middleware/errorHandler';
import centralRouter from '../gateway/src/routes/central';

const CENTRAL_ADMIN_URL = process.env.CENTRAL_TEST_ADMIN_URL;
const CENTRAL_APP_URL = process.env.CENTRAL_TEST_APP_URL;

async function httpJson(
  baseUrl: string,
  path: string,
  options: { method?: string; token?: string; headers?: Record<string, string>; body?: unknown } = {}
) {
  const res = await fetch(`${baseUrl}${path}`, {
    method: options.method ?? 'GET',
    headers: {
      ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
      ...(options.headers ?? {}),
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
    console.log('⏭️ Skipping centralDistributions.test.ts (CENTRAL_TEST_ADMIN_URL / CENTRAL_TEST_APP_URL not set)');
    return;
  }

  console.log('🧪 Running GymDeck Central Phase D6 Distribution Centre Integration Tests...');

  // Generate ephemeral Ed25519 test keypairs (never used in production)
  const keyPair1 = crypto.generateKeyPairSync('ed25519', {
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  });
  const keyPair2 = crypto.generateKeyPairSync('ed25519', {
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  });

  process.env.CENTRAL_JWT_SECRET =
    process.env.CENTRAL_JWT_SECRET || 'test-central-jwt-secret-must-be-at-least-32-chars';
  process.env.CENTRAL_DISTRIBUTION_ED25519_KID = 'test-ed25519-k1';
  process.env.CENTRAL_DISTRIBUTION_ED25519_PRIVATE_KEY = keyPair1.privateKey;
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

  const superAdmin = await createAdminToken('super-d6@gymdeck.internal', 'SUPER_ADMIN');
  const engAdmin = await createAdminToken('eng-d6@gymdeck.internal', 'ENGINEERING_ADMIN');
  const mktAdmin = await createAdminToken('mkt-d6@gymdeck.internal', 'MARKETING_ADMIN');
  const custOps = await createAdminToken('ops-d6@gymdeck.internal', 'CUSTOMER_OPERATIONS');
  const analyst = await createAdminToken('analyst-d6@gymdeck.internal', 'ANALYST');

  // Seed application, installations (PROD + TEST), consent, template, creative, approved campaign
  const [appRow] = await db
    .select()
    .from(centralSchema.centralApplications)
    .where(eq(centralSchema.centralApplications.applicationKey, 'DESKTOP'))
    .limit(1);

  await db.insert(centralSchema.centralInstallations).values([
    {
      installationId: 'inst-prod-001',
      applicationId: appRow!.id,
      applicationKey: 'DESKTOP',
      platform: 'WINDOWS',
      appVersion: '2.4.0',
      distributionChannel: 'DIRECT',
      releaseTrack: 'STABLE',
      status: 'ACTIVE',
      isTestInstallation: false,
    },
    {
      installationId: 'inst-test-001',
      applicationId: appRow!.id,
      applicationKey: 'DESKTOP',
      platform: 'WINDOWS',
      appVersion: '2.4.0',
      distributionChannel: 'DIRECT',
      releaseTrack: 'STABLE',
      status: 'ACTIVE',
      isTestInstallation: true,
    },
    {
      installationId: 'inst-revoked-001',
      applicationId: appRow!.id,
      applicationKey: 'DESKTOP',
      platform: 'WINDOWS',
      appVersion: '2.4.0',
      distributionChannel: 'DIRECT',
      releaseTrack: 'STABLE',
      status: 'REVOKED',
      isTestInstallation: false,
    },
  ]);

  const instKeyProd = crypto.generateKeyPairSync('ed25519', {
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  });
  const instKeyTest = crypto.generateKeyPairSync('ed25519', {
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  });
  const instKeyRevoked = crypto.generateKeyPairSync('ed25519', {
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  });

  await enrollInstallationCredential({
    installationId: 'inst-prod-001',
    credentialKid: 'inst-k1',
    publicKeyPem: instKeyProd.publicKey,
  });
  await enrollInstallationCredential({
    installationId: 'inst-test-001',
    credentialKid: 'inst-k1',
    publicKeyPem: instKeyTest.publicKey,
  });
  await assert.rejects(
    async () =>
      enrollInstallationCredential({
        installationId: 'inst-revoked-001',
        credentialKid: 'inst-k1',
        publicKeyPem: instKeyRevoked.publicKey,
      }),
    /Revoked installation cannot enroll/i
  );

  let nonceSeq = 0;
  const signInstReq = (
    method: string,
    path: string,
    installationId: string,
    privateKeyPem: string,
    customNonce?: string
  ): Record<string, string> => {
    const kid = 'inst-k1';
    const timestamp = new Date().toISOString();
    const nonce = customNonce ?? `nonce-${++nonceSeq}-${Date.now()}`;
    const signingStr = buildInstallationAuthSigningString({
      method,
      path,
      installationId,
      kid,
      timestamp,
      nonce,
    });
    const sig = crypto.sign(null, Buffer.from(signingStr, 'utf8'), privateKeyPem).toString('base64url');
    return {
      'x-central-installation-id': installationId,
      'x-central-installation-kid': kid,
      'x-central-timestamp': timestamp,
      'x-central-nonce': nonce,
      'x-central-signature': sig,
    };
  };

  const [consentRow] = await db
    .insert(centralSchema.centralConsentRecords)
    .values({
      purpose: 'GYMDECK_PROMOTIONAL',
      status: 'GRANTED',
      collectionSource: 'MEMBER_APP',
      policyVersion: 'v2.1',
      recordingActor: 'TEST_SEED',
    })
    .returning();

  const [tpl] = await db
    .insert(centralSchema.centralAdTemplates)
    .values({
      templateKey: 'D6_BANNER',
      name: 'D6 Banner',
      layoutType: 'BANNER',
    })
    .returning();

  const [creative] = await db
    .insert(centralSchema.centralAdCreatives)
    .values({
      templateId: tpl!.id,
      creativeName: 'D6 Creative',
      headline: 'GymDeck 2.4 Available',
      ctaLabel: 'Update',
      ctaTargetUrl: 'https://gymdeck.in/releases',
      status: 'APPROVED',
    })
    .returning();

  const [campaign] = await db
    .insert(centralSchema.centralAdCampaigns)
    .values({
      campaignKey: 'd6-campaign-1',
      name: 'D6 Rollout',
      creativeId: creative!.id,
      status: 'APPROVED',
      priority: 10,
      consentPurpose: 'GYMDECK_PROMOTIONAL',
    })
    .returning();

  const app = express();
  app.use(express.json());
  app.use('/v1/central', centralRouter);
  app.use(errorHandler);

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const address = server.address() as { port: number };
  const baseUrl = `http://127.0.0.1:${address.port}`;

  try {
    // 1. Register Ed25519 public key (no private key in response)
    const regKey = await httpJson(baseUrl, '/v1/central/distributions/keys', {
      method: 'POST',
      token: superAdmin.token,
      body: { kid: 'test-ed25519-k1', publicKeyPem: keyPair1.publicKey },
    });
    assert.equal(regKey.status, 201);
    assert.ok(!JSON.stringify(regKey.body).includes('PRIVATE KEY'));

    // 2. RBAC checks across all 5 roles
    const analystSummary = await httpJson(baseUrl, '/v1/central/distributions/summary', {
      token: analyst.token,
    });
    assert.equal(analystSummary.status, 200);

    const analystList = await httpJson(baseUrl, '/v1/central/distributions', {
      token: analyst.token,
    });
    assert.equal(analystList.status, 403);

    const opsCreate = await httpJson(baseUrl, '/v1/central/distributions', {
      method: 'POST',
      token: custOps.token,
      body: {
        campaignId: campaign!.id,
        applicationKey: 'DESKTOP',
        platforms: ['WINDOWS'],
      },
    });
    assert.equal(opsCreate.status, 403);

    const engKeys = await httpJson(baseUrl, '/v1/central/distributions/keys', {
      token: engAdmin.token,
    });
    assert.equal(engKeys.status, 200);

    // 3. MARKETING_ADMIN creates & activates PRODUCTION distribution
    const createdDist = await httpJson(baseUrl, '/v1/central/distributions', {
      method: 'POST',
      token: mktAdmin.token,
      body: {
        campaignId: campaign!.id,
        applicationKey: 'DESKTOP',
        platforms: ['WINDOWS'],
        minAppVersion: '2.0.0',
        maxAppVersion: '3.0.0',
        releaseTrack: 'STABLE',
        environment: 'PRODUCTION',
      },
    });
    assert.equal(createdDist.status, 201);
    const distId = createdDist.body.data.id as string;

    const activated = await httpJson(baseUrl, `/v1/central/distributions/${distId}/activate`, {
      method: 'POST',
      token: mktAdmin.token,
      body: { note: 'Activate for prod' },
    });
    assert.equal(activated.status, 200);
    assert.equal(activated.body.data.status, 'ACTIVE');
    assert.equal(activated.body.data.manifestVersion, 2);

    // 4. Installation authentication & manifest verification
    const missingAuth = await httpJson(
      baseUrl,
      '/v1/central/distributions/manifest?installationId=inst-prod-001&applicationKey=DESKTOP&platform=WINDOWS&appVersion=2.4.0'
    );
    assert.equal(missingAuth.status, 401);

    const unknownInst = await httpJson(
      baseUrl,
      '/v1/central/distributions/manifest?installationId=unknown-999&applicationKey=DESKTOP&platform=WINDOWS&appVersion=2.4.0',
      { headers: signInstReq('GET', '/v1/central/distributions/manifest', 'unknown-999', instKeyProd.privateKey) }
    );
    assert.equal(unknownInst.status, 401);

    // Impersonation: signed by inst-test-001 but querying inst-prod-001
    const impersonation = await httpJson(
      baseUrl,
      '/v1/central/distributions/manifest?installationId=inst-prod-001&applicationKey=DESKTOP&platform=WINDOWS&appVersion=2.4.0',
      { headers: signInstReq('GET', '/v1/central/distributions/manifest', 'inst-test-001', instKeyTest.privateKey) }
    );
    assert.equal(impersonation.status, 403);

    const revokedInst = await httpJson(
      baseUrl,
      '/v1/central/distributions/manifest?installationId=inst-revoked-001&applicationKey=DESKTOP&platform=WINDOWS&appVersion=2.4.0',
      { headers: signInstReq('GET', '/v1/central/distributions/manifest', 'inst-revoked-001', instKeyRevoked.privateKey) }
    );
    assert.equal(revokedInst.status, 401);

    // PROD installation receives the campaign + replay protection check
    const replayHeaders = signInstReq(
      'GET',
      '/v1/central/distributions/manifest',
      'inst-prod-001',
      instKeyProd.privateKey,
      'fixed-replay-nonce-1'
    );
    const prodManifest = await httpJson(
      baseUrl,
      '/v1/central/distributions/manifest?installationId=inst-prod-001&applicationKey=DESKTOP&platform=WINDOWS&appVersion=2.4.0&releaseTrack=STABLE',
      { headers: replayHeaders }
    );
    assert.equal(prodManifest.status, 200);
    assert.equal(prodManifest.body.data.payload.campaigns.length, 1);
    assert.equal(prodManifest.body.data.payload.kid, 'test-ed25519-k1');

    const replayedReq = await httpJson(
      baseUrl,
      '/v1/central/distributions/manifest?installationId=inst-prod-001&applicationKey=DESKTOP&platform=WINDOWS&appVersion=2.4.0&releaseTrack=STABLE',
      { headers: replayHeaders }
    );
    assert.equal(replayedReq.status, 401);

    // Verify Ed25519 signature
    const regCheck = await verifyManifestWithKeyRegistry(prodManifest.body.data);
    assert.equal(regCheck.valid, true);

    // Tampered signature must fail
    const tampered = structuredClone(prodManifest.body.data);
    tampered.payload.campaigns[0].priority = 999;
    assert.equal(verifyEd25519ManifestSignature(tampered, keyPair1.publicKey), false);

    // Expired manifest must fail
    const expired = structuredClone(prodManifest.body.data);
    expired.payload.validUntil = new Date(Date.now() - 60_000).toISOString();
    const expCheck = await verifyManifestWithKeyRegistry(expired);
    assert.equal(expCheck.valid, false);
    assert.equal(expCheck.reason, 'MANIFEST_EXPIRED');

    // TEST installation must NOT receive PRODUCTION distribution
    const testManifest = await httpJson(
      baseUrl,
      '/v1/central/distributions/manifest?installationId=inst-test-001&applicationKey=DESKTOP&platform=WINDOWS&appVersion=2.4.0&releaseTrack=STABLE',
      { headers: signInstReq('GET', '/v1/central/distributions/manifest', 'inst-test-001', instKeyTest.privateKey) }
    );
    assert.equal(testManifest.status, 200);
    assert.equal(testManifest.body.data.payload.campaigns.length, 0);

    // 5. Consent withdrawal excludes campaign from manifest
    await db
      .update(centralSchema.centralConsentRecords)
      .set({ status: 'WITHDRAWN' })
      .where(eq(centralSchema.centralConsentRecords.id, consentRow!.id));

    const afterWithdraw = await httpJson(
      baseUrl,
      '/v1/central/distributions/manifest?installationId=inst-prod-001&applicationKey=DESKTOP&platform=WINDOWS&appVersion=2.4.0&releaseTrack=STABLE',
      { headers: signInstReq('GET', '/v1/central/distributions/manifest', 'inst-prod-001', instKeyProd.privateKey) }
    );
    assert.equal(afterWithdraw.status, 200);
    assert.equal(afterWithdraw.body.data.payload.campaigns.length, 0);

    // 6. Telemetry acknowledgement idempotency, cross-installation rejection & credential revocation
    const crossInstEvent = await httpJson(baseUrl, '/v1/central/distributions/events', {
      method: 'POST',
      headers: signInstReq('POST', '/v1/central/distributions/events', 'inst-test-001', instKeyTest.privateKey),
      body: {
        installationId: 'inst-prod-001',
        events: [
          {
            eventId: `evt-cross-${Date.now()}`,
            campaignId: campaign!.id,
            applicationKey: 'DESKTOP',
            placementKey: 'STUDIO_DEFAULT',
            platform: 'WINDOWS',
            appVersion: '2.4.0',
            eventType: 'MANIFEST_FETCHED',
            occurredAt: new Date().toISOString(),
          },
        ],
      },
    });
    assert.equal(crossInstEvent.status, 403);

    const evId = `evt-d6-${Date.now()}`;
    const ack1 = await httpJson(baseUrl, '/v1/central/distributions/events', {
      method: 'POST',
      headers: signInstReq('POST', '/v1/central/distributions/events', 'inst-prod-001', instKeyProd.privateKey),
      body: {
        installationId: 'inst-prod-001',
        events: [
          {
            eventId: evId,
            campaignId: campaign!.id,
            applicationKey: 'DESKTOP',
            placementKey: 'STUDIO_DEFAULT',
            platform: 'WINDOWS',
            appVersion: '2.4.0',
            eventType: 'MANIFEST_FETCHED',
            occurredAt: new Date().toISOString(),
          },
        ],
      },
    });
    assert.equal(ack1.status, 202);
    assert.equal(ack1.body.data.accepted, 1);

    const ackDup = await httpJson(baseUrl, '/v1/central/distributions/events', {
      method: 'POST',
      headers: signInstReq('POST', '/v1/central/distributions/events', 'inst-prod-001', instKeyProd.privateKey),
      body: {
        installationId: 'inst-prod-001',
        events: [
          {
            eventId: evId,
            campaignId: campaign!.id,
            applicationKey: 'DESKTOP',
            placementKey: 'STUDIO_DEFAULT',
            platform: 'WINDOWS',
            appVersion: '2.4.0',
            eventType: 'MANIFEST_FETCHED',
            occurredAt: new Date().toISOString(),
          },
        ],
      },
    });
    assert.equal(ackDup.status, 202);
    assert.equal(ackDup.body.data.deduplicated, 1);

    await revokeInstallationCredential('inst-prod-001', 'inst-k1');
    const afterCredRevoke = await httpJson(
      baseUrl,
      '/v1/central/distributions/manifest?installationId=inst-prod-001&applicationKey=DESKTOP&platform=WINDOWS&appVersion=2.4.0',
      { headers: signInstReq('GET', '/v1/central/distributions/manifest', 'inst-prod-001', instKeyProd.privateKey) }
    );
    assert.equal(afterCredRevoke.status, 401);

    // 7. Key rotation & revocation
    await httpJson(baseUrl, '/v1/central/distributions/keys', {
      method: 'POST',
      token: superAdmin.token,
      body: { kid: 'test-ed25519-k2', publicKeyPem: keyPair2.publicKey },
    });
    const revKey = await httpJson(
      baseUrl,
      '/v1/central/distributions/keys/test-ed25519-k1/revoke',
      { method: 'POST', token: superAdmin.token }
    );
    assert.equal(revKey.status, 200);

    const revokedKeyCheck = await verifyManifestWithKeyRegistry(prodManifest.body.data);
    assert.equal(revokedKeyCheck.valid, false);
    assert.equal(revokedKeyCheck.reason, 'REVOKED_SIGNING_KEY');

    // 8. MARKETING_ADMIN cannot revoke distribution (403); SUPER_ADMIN can (200)
    const mktRevoke = await httpJson(baseUrl, `/v1/central/distributions/${distId}/revoke`, {
      method: 'POST',
      token: mktAdmin.token,
      body: {},
    });
    assert.equal(mktRevoke.status, 403);

    const superRevoke = await httpJson(baseUrl, `/v1/central/distributions/${distId}/revoke`, {
      method: 'POST',
      token: superAdmin.token,
      body: { note: 'Revoked' },
    });
    assert.equal(superRevoke.status, 200);
    assert.equal(superRevoke.body.data.status, 'REVOKED');

    // 9. Append-only immutability on central_distribution_lifecycle_events
    const appPool = new Pool({ connectionString: CENTRAL_APP_URL });
    await assert.rejects(
      async () => {
        await appPool.query(
          'DELETE FROM central_distribution_lifecycle_events WHERE distribution_id = $1',
          [distId]
        );
      },
      /permission denied/i,
      'central_app_rw must not be able to delete distribution lifecycle events'
    );
    await appPool.end();

    console.log('✅ All Phase D6 Distribution Centre Integration Tests passed!');
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await closeCentralDatabasePool();
  }
}

main().catch((err) => {
  console.error('❌ centralDistributions.test.ts failed:', err);
  process.exit(1);
});
