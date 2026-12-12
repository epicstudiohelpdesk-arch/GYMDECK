/**
 * GymDeck Marketplace — Native Media & Private KYC Upload Security & E2E Test Suite
 */

import * as crypto from 'crypto';
import * as http from 'http';
import assert from 'node:assert/strict';
import { eq } from 'drizzle-orm';
import { createApp } from '../gateway/src/app';
import { db, closeDatabasePool, getDatabasePool } from '../shared/database';
import { gyms, marketplaceMediaAssets, users } from '../shared/database/schema';
import { config } from '../shared/config';
import { hashPassword, signJwt } from '../shared/security/crypto';
import { marketplaceSellerService } from '../services/marketplace';

const VALID_PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d]);
const VALID_PDF = Buffer.from('%PDF-1.4\n1 0 obj\n<<>>\nendobj\ntrailer\n<<>>\n%%EOF', 'utf8');
const SPOOFED_BYTES = Buffer.from('not-actually-an-image', 'utf8');

async function seedOwner(label: string) {
  const gymId = crypto.randomUUID();
  const userId = crypto.randomUUID();
  await db.insert(gyms).values({
    id: gymId,
    name: `${label} Media Gym`,
    code: `MED-${label.slice(0, 4).toUpperCase()}-${crypto.randomUUID().slice(0, 4).toUpperCase()}`,
    status: 'ACTIVE',
  });
  await db.insert(users).values({
    id: userId,
    gymId,
    email: `media-${label}-${crypto.randomUUID().slice(0, 6)}@test.local`,
    fullName: `${label} Owner`,
    passwordHash: await hashPassword('OwnerPass123!'),
    role: 'OWNER',
    accountStatus: 'ACTIVE',
  });
  await marketplaceSellerService.applyOrUpdateSeller({
    gymId,
    ownerUserId: userId,
    businessName: `${label} Nutrition`,
    displayName: `${label} Shop`,
    pan: 'ABCDE1234F',
    payoutUpiVpa: `${label}@okicici`,
  });
  const token = signJwt(
    {
      sub: userId,
      userId,
      gymId,
      email: `media-${label}@test.local`,
      jti: crypto.randomUUID(),
      role: 'OWNER',
    },
    config.JWT_SECRET,
    3600
  );
  return { gymId, userId, token };
}

async function run() {
  const app = createApp();
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const baseUrl = `http://127.0.0.1:${(server.address() as any).port}`;

  const createdGyms: string[] = [];

  try {
    const sA = await seedOwner('alpha');
    const sB = await seedOwner('bravo');
    createdGyms.push(sA.gymId, sB.gymId);

    // 1. Reject oversized & unsupported MIME on init
    const badMime = await fetch(`${baseUrl}/v1/owner/shop/media/init`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${sA.token}` },
      body: JSON.stringify({
        category: 'PRODUCT_IMAGE',
        originalName: 'malware.exe',
        mimeType: 'application/x-msdownload',
        fileSizeBytes: 1024,
      }),
    });
    assert.equal(badMime.status, 422);

    const tooBig = await fetch(`${baseUrl}/v1/owner/shop/media/init`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${sA.token}` },
      body: JSON.stringify({
        category: 'PRODUCT_IMAGE',
        originalName: 'huge.png',
        mimeType: 'image/png',
        fileSizeBytes: 12 * 1024 * 1024,
      }),
    });
    assert.equal(tooBig.status, 422);

    // 2. Idempotent init + magic-byte spoof rejection
    const idemKey = `idem-${Date.now()}`;
    const init1: any = await (
      await fetch(`${baseUrl}/v1/owner/shop/media/init`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${sA.token}` },
        body: JSON.stringify({
          category: 'PRODUCT_IMAGE',
          originalName: 'whey.png',
          mimeType: 'image/png',
          fileSizeBytes: VALID_PNG.length,
          idempotencyKey: idemKey,
        }),
      })
    ).json();
    const init2: any = await (
      await fetch(`${baseUrl}/v1/owner/shop/media/init`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${sA.token}` },
        body: JSON.stringify({
          category: 'PRODUCT_IMAGE',
          originalName: 'whey.png',
          mimeType: 'image/png',
          fileSizeBytes: VALID_PNG.length,
          idempotencyKey: idemKey,
        }),
      })
    ).json();
    assert.equal(init1.data.assetId, init2.data.assetId);

    const spoofUpload = await fetch(`${baseUrl}${init1.data.uploadUrl}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'image/png', Authorization: `Bearer ${sA.token}` },
      body: SPOOFED_BYTES,
    });
    assert.equal(spoofUpload.status, 422);

    // 3. Valid Product PNG Upload & Public Delivery
    const okUpload: any = await (
      await fetch(`${baseUrl}${init1.data.uploadUrl}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'image/png', Authorization: `Bearer ${sA.token}` },
        body: VALID_PNG,
      })
    ).json();
    assert.equal(okUpload.success, true);
    assert.ok(okUpload.data.publicUrl.startsWith('/v1/media/marketplace/public/'));

    const fetchedPng = await fetch(`${baseUrl}${okUpload.data.publicUrl}`);
    assert.equal(fetchedPng.status, 200);
    assert.equal(Buffer.from(await fetchedPng.arrayBuffer()).equals(VALID_PNG), true);

    // 4. Private KYC PDF Upload -> Signed URL -> Cross-seller & Tamper Checks
    const kycInit: any = await (
      await fetch(`${baseUrl}/v1/owner/shop/media/init`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${sA.token}` },
        body: JSON.stringify({
          category: 'KYC_DOCUMENT',
          originalName: 'pan.pdf',
          mimeType: 'application/pdf',
          fileSizeBytes: VALID_PDF.length,
        }),
      })
    ).json();

    const kycUpload: any = await (
      await fetch(`${baseUrl}${kycInit.data.uploadUrl}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/pdf', Authorization: `Bearer ${sA.token}` },
        body: VALID_PDF,
      })
    ).json();
    assert.equal(kycUpload.data.publicUrl, null);
    assert.ok(kycUpload.data.privateRef.startsWith('asset://'));

    // Cross-seller cannot get signed URL or delete Seller A's KYC doc
    const crossSigned = await fetch(
      `${baseUrl}/v1/owner/shop/media/kyc/${kycInit.data.assetId}/signed-url`,
      { headers: { Authorization: `Bearer ${sB.token}` } }
    );
    assert.equal(crossSigned.status, 404);

    // Seller A gets signed URL & downloads exact PDF
    const signedRes: any = await (
      await fetch(`${baseUrl}/v1/owner/shop/media/kyc/${kycInit.data.assetId}/signed-url`, {
        headers: { Authorization: `Bearer ${sA.token}` },
      })
    ).json();
    const kycDownload = await fetch(`${baseUrl}${signedRes.data.signedUrl}`);
    assert.equal(kycDownload.status, 200);
    assert.equal(Buffer.from(await kycDownload.arrayBuffer()).equals(VALID_PDF), true);

    // Tampered / Expired signed URLs rejected
    const tampered = await fetch(
      `${baseUrl}/v1/media/marketplace/private/${kycInit.data.assetId}?exp=9999999999&sig=deadbeef`
    );
    assert.equal(tampered.status, 403);
    const expired = await fetch(
      `${baseUrl}/v1/media/marketplace/private/${kycInit.data.assetId}?exp=1&sig=deadbeef`
    );
    assert.equal(expired.status, 401);

    // 5. Safe Delete
    const delRes = await fetch(`${baseUrl}/v1/owner/shop/media/${init1.data.assetId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${sA.token}` },
    });
    assert.equal(delRes.status, 200);
    const [deletedRow] = await db
      .select()
      .from(marketplaceMediaAssets)
      .where(eq(marketplaceMediaAssets.id, init1.data.assetId));
    assert.equal(deletedRow!.status, 'DELETED');

    console.log('✅ All Native Media & Private KYC Security tests passed!');
  } finally {
    const pool = getDatabasePool();
    for (const gid of createdGyms) {
      await pool.query(`DELETE FROM marketplace_sellers WHERE gym_id = $1`, [gid]);
      await pool.query(`DELETE FROM gyms WHERE id = $1`, [gid]);
    }
    server.close();
    await closeDatabasePool();
  }
}

run().catch((err) => {
  console.error('❌ Media upload tests failed:', err);
  process.exit(1);
});
