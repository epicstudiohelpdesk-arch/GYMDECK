/**
 * GymDeck Marketplace — Production Security, RBAC, Financial & Multi-Seller HTTP E2E Suite
 */

import * as crypto from 'crypto';
import * as http from 'http';
import assert from 'node:assert/strict';
import { eq } from 'drizzle-orm';
import { createApp } from '../gateway/src/app';
import { db, closeDatabasePool, getDatabasePool } from '../shared/database';
import {
  getCentralDatabase,
  closeCentralDatabasePool,
  centralSchema,
} from '../shared/central-database';
import { gyms, gymMembers, marketplaceOrders, marketplaceProducts, users } from '../shared/database/schema';
import { config } from '../shared/config';
import { getCentralConfig } from '../shared/central-config';
import { hashPassword, signJwt } from '../shared/security/crypto';
import { signCentralAccessToken } from '../shared/central-security/centralJwt';
import {
  marketplaceCatalogService,
  marketplaceSellerService,
} from '../services/marketplace';

async function apiReq(
  baseUrl: string,
  method: string,
  path: string,
  token?: string,
  body?: unknown
): Promise<{ status: number; json: any }> {
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => null);
  return { status: res.status, json };
}

async function seedGymAndRoles(label: string) {
  const gymId = crypto.randomUUID();
  const [gym] = await db
    .insert(gyms)
    .values({
      id: gymId,
      name: `${label} Arena`,
      code: `SEC-${label.slice(0, 4).toUpperCase()}-${crypto.randomUUID().slice(0, 4).toUpperCase()}`,
      status: 'ACTIVE',
    })
    .returning();

  const makeUser = async (role: string) => {
    const id = crypto.randomUUID();
    await db.insert(users).values({
      id,
      gymId,
      email: `${role.toLowerCase()}-${crypto.randomUUID().slice(0, 6)}@${label}.test`,
      fullName: `${label} ${role}`,
      passwordHash: await hashPassword('Pass123456!'),
      role,
      // Intentionally grant broad permissions to test role-level guard (AUD-04)
      permissions: ['settings.read', 'settings.write', 'payments.read', 'payments.write'],
      accountStatus: 'ACTIVE',
    });
    const token = signJwt(
      {
        sub: id,
        userId: id,
        gymId,
        email: `${role.toLowerCase()}@${label}.test`,
        jti: crypto.randomUUID(),
        role: role as any,
        permissions: ['settings.read', 'settings.write', 'payments.read', 'payments.write'],
      },
      config.JWT_SECRET,
      3600
    );
    return { id, token };
  };

  const owner = await makeUser('OWNER');
  const manager = await makeUser('MANAGER');
  const trainer = await makeUser('TRAINER');
  const receptionist = await makeUser('RECEPTIONIST');
  const staff = await makeUser('STAFF');

  const [member] = await db
    .insert(gymMembers)
    .values({
      gymId,
      memberCode: `MEM-${crypto.randomUUID().slice(0, 6).toUpperCase()}`,
      fullName: `${label} Buyer`,
      phone: `91${Math.floor(10000000 + Math.random() * 89999999)}`,
      membershipStatus: 'ACTIVE',
    })
    .returning();

  const memberToken = signJwt(
    {
      sub: crypto.randomUUID(),
      gymId,
      memberId: member!.id,
      email: `buyer-${label}@test.local`,
      jti: crypto.randomUUID(),
      role: 'MEMBER',
    },
    config.JWT_SECRET,
    3600
  );

  return { gymId: gym!.id, owner, manager, trainer, receptionist, staff, memberId: member!.id, memberToken };
}

async function run() {
  const app = createApp();
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const addr = server.address() as any;
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  const createdGyms: string[] = [];
  const createdCentralAdminIds: string[] = [];
  const centralDb = getCentralDatabase();
  const centralCfg = getCentralConfig();

  // Save original feature flags to restore safely in finally
  const [origFlags] = await centralDb
    .select()
    .from(centralSchema.marketplaceFeatureFlags)
    .where(eq(centralSchema.marketplaceFeatureFlags.flagKey, 'global'))
    .limit(1);

  try {
    const tA = await seedGymAndRoles('alpha');
    const tB = await seedGymAndRoles('beta');
    createdGyms.push(tA.gymId, tB.gymId);

    // Seed temporary Central ANALYST & SUPER_ADMIN sessions for RBAC test
    const analystId = crypto.randomUUID();
    const analystSessId = crypto.randomUUID();
    createdCentralAdminIds.push(analystId);
    await centralDb.insert(centralSchema.centralAdminUsers).values({
      id: analystId,
      email: `analyst-${analystId.slice(0, 6)}@central.test`,
      fullName: 'Audit Analyst',
      passwordHash: await hashPassword('CentralPass123!'),
      roleKey: 'ANALYST',
      mfaEnabled: true,
      status: 'ACTIVE',
    });
    await centralDb.insert(centralSchema.centralAdminSessions).values({
      id: analystSessId,
      adminUserId: analystId,
      csrfTokenHash: 'test-hash',
      mfaVerifiedAt: new Date(),
      expiresAt: new Date(Date.now() + 3600_000),
    });
    const analystToken = signCentralAccessToken(
      {
        adminUserId: analystId,
        email: `analyst-${analystId.slice(0, 6)}@central.test`,
        roleKey: 'ANALYST',
        sessionId: analystSessId,
      },
      centralCfg.jwtSecret,
      3600
    );

    const superId = crypto.randomUUID();
    const superSessId = crypto.randomUUID();
    createdCentralAdminIds.push(superId);
    await centralDb.insert(centralSchema.centralAdminUsers).values({
      id: superId,
      email: `super-${superId.slice(0, 6)}@central.test`,
      fullName: 'Audit Super',
      passwordHash: await hashPassword('CentralPass123!'),
      roleKey: 'SUPER_ADMIN',
      mfaEnabled: true,
      status: 'ACTIVE',
    });
    await centralDb.insert(centralSchema.centralAdminSessions).values({
      id: superSessId,
      adminUserId: superId,
      csrfTokenHash: 'test-hash',
      mfaVerifiedAt: new Date(),
      expiresAt: new Date(Date.now() + 3600_000),
    });
    const superToken = signCentralAccessToken(
      {
        adminUserId: superId,
        email: `super-${superId.slice(0, 6)}@central.test`,
        roleKey: 'SUPER_ADMIN',
        sessionId: superSessId,
      },
      centralCfg.jwtSecret,
      3600
    );

    console.log('--- Phase 2: RBAC & Security Matrix (HTTP Routes) ---');
    // Unauthenticated
    assert.equal((await apiReq(baseUrl, 'GET', '/v1/owner/shop/seller')).status, 401);
    assert.equal((await apiReq(baseUrl, 'GET', '/v1/member/shop/products')).status, 401);
    assert.equal((await apiReq(baseUrl, 'GET', '/v1/central/marketplace/overview')).status, 401);

    // Owner vs Manager vs Trainer vs Receptionist vs Staff (AUD-04)
    assert.equal((await apiReq(baseUrl, 'GET', '/v1/owner/shop/seller', tA.owner.token)).status, 200);
    assert.equal((await apiReq(baseUrl, 'GET', '/v1/owner/shop/seller', tA.manager.token)).status, 200);
    assert.equal((await apiReq(baseUrl, 'GET', '/v1/owner/shop/seller', tA.trainer.token)).status, 403);
    assert.equal((await apiReq(baseUrl, 'GET', '/v1/owner/shop/seller', tA.receptionist.token)).status, 403);
    assert.equal((await apiReq(baseUrl, 'GET', '/v1/owner/shop/seller', tA.staff.token)).status, 403);
    assert.equal((await apiReq(baseUrl, 'GET', '/v1/owner/shop/payouts', tA.trainer.token)).status, 403);

    // Central isolation & permissions
    assert.equal(
      (await apiReq(baseUrl, 'GET', '/v1/central/marketplace/overview', tA.owner.token)).status,
      401
    );
    assert.equal(
      (await apiReq(baseUrl, 'GET', '/v1/central/marketplace/overview', analystToken)).status,
      200
    );
    assert.equal(
      (
        await apiReq(baseUrl, 'POST', `/v1/central/marketplace/disputes/${crypto.randomUUID()}/resolve`, analystToken, {
          status: 'RESOLVED_BUYER',
          notes: 'Should fail RBAC',
        })
      ).status,
      403
    );
    console.log('✅ HTTP RBAC & Central permission isolation verified.');

    // Setup approved Seller A & Seller B + live products
    const setupSellerAndProduct = async (
      tenant: typeof tA,
      label: string,
      stockQty: number,
      priceMinor: number
    ) => {
      const sel = await marketplaceSellerService.applyOrUpdateSeller({
        gymId: tenant.gymId,
        ownerUserId: tenant.owner.id,
        businessName: `${label} Corp`,
        displayName: `${label} Shop`,
        pan: 'ABCDE1234F',
        payoutUpiVpa: `${label.toLowerCase()}@okicici`,
      });
      await marketplaceSellerService.addKycDocument({
        sellerId: sel.id,
        docType: 'PAN',
        fileUrl: 'https://vault.local/pan.pdf',
      });
      await marketplaceSellerService.submitForReview(sel.id);
      await marketplaceSellerService.adminReviewSeller({
        sellerId: sel.id,
        adminId: superId,
        action: 'APPROVE',
      });

      const prod = await marketplaceCatalogService.createProduct({
        sellerId: sel.id,
        gymId: tenant.gymId,
        title: `${label} Whey 1kg`,
        brand: label,
        category: 'SUPPLEMENTS',
        description: 'Pure whey supplement',
        ingredients: 'Whey Isolate, Cocoa',
        fssaiLicense: '10020030040050',
        supportsGymPickup: true,
        supportsSelfDelivery: true,
        supportsPlatformCourier: true,
        variants: [
          {
            sku: `SKU-${label.toUpperCase()}-1`,
            mrpMinor: priceMinor + 20_000,
            priceMinor,
            stockQty,
            batchNumber: 'B1',
            expiryDate: '2027-12-31',
          },
        ],
      });
      await marketplaceCatalogService.submitForModeration(sel.id, prod.id);
      await marketplaceCatalogService.adminModerateProduct({
        productId: prod.id,
        adminId: superId,
        action: 'APPROVE',
      });
      return { seller: sel, product: prod, variantId: prod.variants[0]!.id };
    };

    const sA = await setupSellerAndProduct(tA, 'Alpha', 2, 100_000); // 2 units @ ₹1,000
    const sB = await setupSellerAndProduct(tB, 'Beta', 5, 150_000); // 5 units @ ₹1,500

    console.log('--- Phase 3 & 4: Stock Sync, Multi-Seller Checkout, Concurrent Cancel & Dispatch ---');
    // Enable P2 + P3 + Platform Courier for multi-seller & courier matrix test
    await centralDb
      .update(centralSchema.marketplaceFeatureFlags)
      .set({
        phaseP1Enabled: true,
        phaseP2Enabled: true,
        phaseP3Enabled: true,
        allowPlatformCourier: true,
      })
      .where(eq(centralSchema.marketplaceFeatureFlags.flagKey, 'global'));

    // Live DB search suggestions over HTTP (ALL vs OWN_GYM scope + limit + fuzzy typo recovery)
    const suggAllRes = await apiReq(baseUrl, 'GET', '/v1/member/shop/suggestions?q=whey&scope=ALL&limit=10', tA.memberToken);
    assert.equal(suggAllRes.status, 200);
    assert.equal(suggAllRes.json.data.matchMode, 'EXACT');
    assert.ok(suggAllRes.json.data.products.length >= 2);

    const suggOwnRes = await apiReq(baseUrl, 'GET', '/v1/member/shop/suggestions?q=beta&scope=OWN_GYM', tA.memberToken);
    assert.equal(suggOwnRes.status, 200);
    assert.equal(suggOwnRes.json.data.products.length, 0);

    const suggFuzzyRes = await apiReq(baseUrl, 'GET', '/v1/member/shop/suggestions?q=alpa+wey&scope=ALL', tA.memberToken);
    assert.equal(suggFuzzyRes.status, 200);
    assert.equal(suggFuzzyRes.json.data.matchMode, 'FUZZY');
    assert.ok(suggFuzzyRes.json.data.products.some((p: any) => p.id === sA.product.id));

    // Multi-seller cart: Member A adds 2 units of sA (depleting sA to 0!) + 1 unit of sB
    assert.equal(
      (await apiReq(baseUrl, 'POST', '/v1/member/shop/cart/items', tA.memberToken, { variantId: sA.variantId, qty: 2 })).status,
      201
    );
    assert.equal(
      (await apiReq(baseUrl, 'POST', '/v1/member/shop/cart/items', tA.memberToken, { variantId: sB.variantId, qty: 1 })).status,
      201
    );

    // Verify checkout preview shipping (2 sellers x ₹29 = ₹58 = 5800) matches final checkout
    const previewRes = await apiReq(baseUrl, 'POST', '/v1/member/shop/checkout/preview', tA.memberToken, {
      fulfilmentMode: 'SELLER_SELF_DELIVERY',
    });
    assert.equal(previewRes.status, 200);
    assert.equal(previewRes.json.data.shippingMinor, 5800);

    const checkoutRes = await apiReq(baseUrl, 'POST', '/v1/member/shop/checkout', tA.memberToken, {
      fulfilmentMode: 'SELLER_SELF_DELIVERY',
      paymentMethod: 'COMPANY_UPI',
      shippingAddress: { line1: 'MG Road 12', city: 'Bengaluru', pincode: '560001' },
    });
    assert.equal(checkoutRes.status, 201);
    assert.equal(checkoutRes.json.data.totalMinor, previewRes.json.data.totalMinor);
    assert.equal(checkoutRes.json.data.orders.length, 2);

    // AUD-05: Product A availability reached 0 -> must now be OUT_OF_STOCK!
    const [prodAAfter] = await db
      .select()
      .from(marketplaceProducts)
      .where(eq(marketplaceProducts.id, sA.product.id));
    assert.equal(prodAAfter!.status, 'OUT_OF_STOCK');

    // Submit UTR & Approve payment via Central HTTP endpoint
    const utr = `UTRSEC${Date.now().toString().slice(-6)}`;
    const utrRes = await apiReq(
      baseUrl,
      'POST',
      `/v1/member/shop/payments/${checkoutRes.json.data.paymentId}/utr`,
      tA.memberToken,
      { utrReference: utr }
    );
    assert.equal(utrRes.status, 200);

    const verifyRes = await apiReq(
      baseUrl,
      'POST',
      `/v1/central/marketplace/payments/${checkoutRes.json.data.paymentId}/verify`,
      superToken,
      { decision: 'APPROVE' }
    );
    assert.equal(verifyRes.status, 200);

    const orderAId = checkoutRes.json.data.orders.find((o: any) => o.sellerId === sA.seller.id)!.id as string;
    const orderBId = checkoutRes.json.data.orders.find((o: any) => o.sellerId === sB.seller.id)!.id as string;

    // Cross-seller & Cross-member HTTP IDOR checks
    assert.equal(
      (await apiReq(baseUrl, 'POST', `/v1/owner/shop/orders/${orderAId}/accept`, tB.owner.token)).status,
      404
    );
    assert.equal(
      (
        await apiReq(baseUrl, 'POST', `/v1/owner/shop/orders/${orderAId}/dispute`, tB.owner.token, {
          subject: 'Cross seller dispute',
          description: 'Must fail',
        })
      ).status,
      404
    );
    assert.equal(
      (
        await apiReq(baseUrl, 'POST', `/v1/member/shop/orders/${orderAId}/dispute`, tB.memberToken, {
          subject: 'Cross member dispute',
          description: 'Must fail',
        })
      ).status,
      404
    );
    assert.equal(
      (await apiReq(baseUrl, 'POST', `/v1/member/shop/orders/${orderAId}/cancel`, tB.memberToken, {})).status,
      404
    );

    // Concurrent cancellations on PAID Order A -> strictly 1 REFUND_CLAWBACK, stock restored & LIVE!
    const concurrentCancels = await Promise.all([
      apiReq(baseUrl, 'POST', `/v1/member/shop/orders/${orderAId}/cancel`, tA.memberToken, {}),
      apiReq(baseUrl, 'POST', `/v1/member/shop/orders/${orderAId}/cancel`, tA.memberToken, {}),
      apiReq(baseUrl, 'POST', `/v1/member/shop/orders/${orderAId}/cancel`, tA.memberToken, {}),
    ]);
    assert.ok(concurrentCancels.every((r) => r.status === 200));

    const clawbackCount = await getDatabasePool().query(
      `SELECT COUNT(*)::int AS cnt FROM marketplace_ledger_entries WHERE order_id = $1 AND entry_type = 'REFUND_CLAWBACK'`,
      [orderAId]
    );
    assert.equal(clawbackCount.rows[0].cnt, 1, 'Concurrent cancel must create strictly 1 clawback row');

    // AUD-05 restored on cancellation!
    const [prodARestored] = await db
      .select()
      .from(marketplaceProducts)
      .where(eq(marketplaceProducts.id, sA.product.id));
    assert.equal(prodARestored!.status, 'LIVE');

    // Fulfilment & Dispatch via Seller Own Courier on Order B
    assert.equal(
      (await apiReq(baseUrl, 'POST', `/v1/owner/shop/orders/${orderBId}/accept`, tB.owner.token)).status,
      200
    );
    assert.equal(
      (await apiReq(baseUrl, 'POST', `/v1/owner/shop/orders/${orderBId}/pack`, tB.owner.token)).status,
      200
    );
    const dispB = await apiReq(baseUrl, 'POST', `/v1/owner/shop/orders/${orderBId}/dispatch`, tB.owner.token, {
      provider: 'SELLER_OWN',
      courierName: 'BlueDart Local',
      awbNumber: 'BD-99887766',
    });
    assert.equal(dispB.status, 200);
    assert.equal(dispB.json.data.awbNumber, 'BD-99887766');

    const delivB = await apiReq(baseUrl, 'POST', `/v1/owner/shop/orders/${orderBId}/deliver-self`, tB.owner.token, {});
    assert.equal(delivB.status, 200);
    assert.equal(delivB.json.data.status, 'RETURN_WINDOW');

    // Platform Courier (SHIPROCKET sandbox) + webhook transition test on a fresh order
    await apiReq(baseUrl, 'POST', '/v1/member/shop/cart/items', tA.memberToken, {
      variantId: sB.variantId,
      qty: 1,
    });
    const chkCourier = await apiReq(baseUrl, 'POST', '/v1/member/shop/checkout', tA.memberToken, {
      fulfilmentMode: 'PLATFORM_COURIER',
      paymentMethod: 'COMPANY_UPI',
      shippingAddress: { line1: 'HSR Sector 2', city: 'Bengaluru', pincode: '560102' },
    });
    assert.equal(chkCourier.status, 201);
    const ordCourierId = chkCourier.json.data.orders[0].id as string;
    await apiReq(
      baseUrl,
      'POST',
      `/v1/member/shop/payments/${chkCourier.json.data.paymentId}/utr`,
      tA.memberToken,
      { utrReference: `UTRSB${Date.now().toString().slice(-6)}` }
    );
    await apiReq(
      baseUrl,
      'POST',
      `/v1/central/marketplace/payments/${chkCourier.json.data.paymentId}/verify`,
      superToken,
      { decision: 'APPROVE' }
    );
    await apiReq(baseUrl, 'POST', `/v1/owner/shop/orders/${ordCourierId}/accept`, tB.owner.token);
    await apiReq(baseUrl, 'POST', `/v1/owner/shop/orders/${ordCourierId}/pack`, tB.owner.token);
    const dispSR = await apiReq(
      baseUrl,
      'POST',
      `/v1/owner/shop/orders/${ordCourierId}/dispatch`,
      tB.owner.token,
      { provider: 'SHIPROCKET' }
    );
    assert.equal(dispSR.status, 200);
    const sandboxAwb = dispSR.json.data.awbNumber as string;
    assert.ok(sandboxAwb.startsWith('SR-SANDBOX-'));

    // Courier webhook transitions SHIPPED -> RETURN_WINDOW cleanly
    const whRes = await apiReq(baseUrl, 'POST', '/v1/webhooks/courier/shiprocket', undefined, {
      awb: sandboxAwb,
      current_status: 'DELIVERED',
    });
    assert.equal(whRes.status, 200);
    assert.equal(whRes.json.status, 'RETURN_WINDOW');

    const [ordCourierFinal] = await db
      .select()
      .from(marketplaceOrders)
      .where(eq(marketplaceOrders.id, ordCourierId));
    assert.equal(ordCourierFinal!.status, 'RETURN_WINDOW');

    console.log('✅ All Security, Multi-Seller, Concurrent Cancel, Stock Sync & Webhook tests passed!');
  } finally {
    if (origFlags) {
      await centralDb
        .update(centralSchema.marketplaceFeatureFlags)
        .set({
          phaseP1Enabled: origFlags.phaseP1Enabled,
          phaseP2Enabled: origFlags.phaseP2Enabled,
          phaseP3Enabled: origFlags.phaseP3Enabled,
          allowPlatformCourier: origFlags.allowPlatformCourier,
        })
        .where(eq(centralSchema.marketplaceFeatureFlags.flagKey, 'global'));
    }

    const pool = getDatabasePool();
    for (const gid of createdGyms) {
      await pool.query(
        `DELETE FROM marketplace_ledger_entries WHERE seller_id IN (SELECT id FROM marketplace_sellers WHERE gym_id = $1)`,
        [gid]
      );
      await pool.query(
        `DELETE FROM marketplace_payouts WHERE seller_id IN (SELECT id FROM marketplace_sellers WHERE gym_id = $1)`,
        [gid]
      );
      await pool.query(`DELETE FROM marketplace_orders WHERE gym_id = $1`, [gid]);
      await pool.query(`DELETE FROM marketplace_sellers WHERE gym_id = $1`, [gid]);
      await pool.query(`DELETE FROM gyms WHERE id = $1`, [gid]);
    }
    for (const aid of createdCentralAdminIds) {
      await centralDb
        .delete(centralSchema.centralAdminSessions)
        .where(eq(centralSchema.centralAdminSessions.adminUserId, aid));
      await centralDb
        .update(centralSchema.centralAdminUsers)
        .set({ status: 'REVOKED' })
        .where(eq(centralSchema.centralAdminUsers.id, aid));
    }

    server.close();
    await closeDatabasePool();
    await closeCentralDatabasePool();
  }
}

run().catch((err) => {
  console.error('❌ HTTP Security/E2E suite failed:', err);
  process.exit(1);
});
