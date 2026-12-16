/**
 * GymDeck Marketplace — Flipkart-Style Express Buy Now, COD & YouPI-PG Checkout E2E Test
 */

import * as crypto from 'crypto';
import * as http from 'http';
import assert from 'node:assert/strict';
import { eq } from 'drizzle-orm';
import { createApp } from '../gateway/src/app';
import { db, closeDatabasePool } from '../shared/database';
import { closeCentralDatabasePool } from '../shared/central-database';
import {
  gyms,
  gymMembers,
  marketplaceOrders,
  marketplacePayments,
  marketplaceProductVariants,
  marketplaceProducts,
  marketplaceSellers,
  marketplaceLedgerEntries,
  youpiPaymentSessions,
  users,
} from '../shared/database/schema';
import { config } from '../shared/config';
import { hashPassword, signJwt } from '../shared/security/crypto';

async function apiReq(
  baseUrl: string,
  method: string,
  path: string,
  token?: string,
  body?: unknown,
  extraHeaders?: Record<string, string>
): Promise<{ status: number; json: any }> {
  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(extraHeaders || {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  const json = await res.json().catch(() => null);
  return { status: res.status, json };
}

async function run(): Promise<void> {
  console.log('🧪 Running Flipkart-Style Express Buy Now, COD & YouPI Checkout E2E Test...');

  const prevEnabled = config.YOUPI_ENABLED;
  const prevMode = config.YOUPI_MODE;
  const prevSecret = config.YOUPI_WEBHOOK_SECRET;

  // Use mock YouPI mode + explicit webhook secret for deterministic CI test execution
  config.YOUPI_ENABLED = true;
  config.YOUPI_MODE = 'mock';
  config.YOUPI_WEBHOOK_SECRET = 'test_flipkart_youpi_webhook_secret_32';

  const app = createApp();
  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
  const addr = server.address() as { port: number };
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  const gymId = crypto.randomUUID();
  const ownerId = crypto.randomUUID();
  let sellerIdCleanup: string | null = null;

  try {
    await db.insert(gyms).values({
      id: gymId,
      name: 'Flipkart Test Gym',
      code: `FK-${crypto.randomUUID().slice(0, 6).toUpperCase()}`,
      status: 'ACTIVE',
    });

    await db.insert(users).values({
      id: ownerId,
      gymId,
      email: `owner-${crypto.randomUUID().slice(0, 6)}@fk.test`,
      fullName: 'Owner Test',
      passwordHash: await hashPassword('Pass123456!'),
      role: 'OWNER',
      permissions: ['settings.read', 'settings.write', 'payments.read', 'payments.write'],
      accountStatus: 'ACTIVE',
    });

    const ownerToken = signJwt(
      {
        sub: ownerId,
        userId: ownerId,
        gymId,
        email: 'owner@fk.test',
        jti: crypto.randomUUID(),
        role: 'OWNER',
        permissions: ['settings.read', 'settings.write', 'payments.read', 'payments.write'],
      },
      config.JWT_SECRET,
      3600
    );

    const [member] = await db
      .insert(gymMembers)
      .values({
        gymId,
        memberCode: `MEM-${crypto.randomUUID().slice(0, 6).toUpperCase()}`,
        fullName: 'Flipkart Buyer',
        phone: '9876543210',
        membershipStatus: 'ACTIVE',
      })
      .returning();

    const memberToken = signJwt(
      {
        sub: crypto.randomUUID(),
        gymId,
        memberId: member!.id,
        email: 'buyer@fk.test',
        jti: crypto.randomUUID(),
        role: 'MEMBER',
      },
      config.JWT_SECRET,
      3600
    );

    const [seller] = await db
      .insert(marketplaceSellers)
      .values({
        gymId,
        ownerUserId: ownerId,
        sellerType: 'GYM_OWNER',
        displayName: 'Alpha Nutrition',
        businessName: 'Alpha Nutrition Pvt Ltd',
        status: 'APPROVED',
        panLast4: '123F',
        verifiedBadge: true,
      })
      .returning();
    sellerIdCleanup = seller!.id;

    const [productA] = await db
      .insert(marketplaceProducts)
      .values({
        sellerId: seller!.id,
        gymId,
        title: 'Cart Whey Isolate',
        slug: `cart-whey-${crypto.randomUUID().slice(0, 6)}`,
        brand: 'Alpha',
        category: 'SUPPLEMENTS',
        description: 'Pure whey isolate',
        status: 'LIVE',
        supportsGymPickup: true,
        supportsSelfDelivery: true,
        supportsPlatformCourier: true,
      })
      .returning();

    const [variantA] = await db
      .insert(marketplaceProductVariants)
      .values({
        productId: productA!.id,
        sku: `CART-${crypto.randomUUID().slice(0, 6)}`,
        sizeLabel: '1 kg',
        mrpMinor: 299900,
        priceMinor: 249900,
        gstRateBps: 1800,
        stockQty: 15,
        reservedQty: 0,
      })
      .returning();

    const [productB] = await db
      .insert(marketplaceProducts)
      .values({
        sellerId: seller!.id,
        gymId,
        title: 'BuyNow Creatine Monohydrate',
        slug: `buynow-creatine-${crypto.randomUUID().slice(0, 6)}`,
        brand: 'Alpha',
        category: 'SUPPLEMENTS',
        description: 'Micronized creatine',
        status: 'LIVE',
        supportsGymPickup: true,
        supportsSelfDelivery: true,
        supportsPlatformCourier: true,
      })
      .returning();
    sellerIdCleanup = seller!.id;

    const [variantB] = await db
      .insert(marketplaceProductVariants)
      .values({
        productId: productB!.id,
        sku: `BUYNOW-${crypto.randomUUID().slice(0, 6)}`,
        sizeLabel: '250 g',
        mrpMinor: 99900,
        priceMinor: 79900,
        gstRateBps: 1800,
        stockQty: 10,
        reservedQty: 0,
      })
      .returning();

    // 1. Add Variant A to Cart (should stay intact during direct Buy Now of Variant B)
    const addRes = await apiReq(baseUrl, 'POST', '/v1/member/shop/cart/items', memberToken, {
      variantId: variantA!.id,
      qty: 1,
    });
    assert.equal(addRes.status, 201);

    // 2. Preview Express Buy Now of Variant B (qty 2) with SELLER_SELF_DELIVERY
    const prevRes = await apiReq(
      baseUrl,
      'POST',
      '/v1/member/shop/checkout/preview',
      memberToken,
      {
        fulfilmentMode: 'SELLER_SELF_DELIVERY',
        directItems: [{ variantId: variantB!.id, qty: 2 }],
      }
    );
    assert.equal(prevRes.status, 200);
    assert.equal(prevRes.json.data.cart.items.length, 1);
    assert.equal(prevRes.json.data.cart.items[0].variantId, variantB!.id);
    assert.equal(prevRes.json.data.cart.totalItems, 2);
    assert.ok(prevRes.json.data.allowedPaymentMethods.includes('YOUPI_UPI'));
    assert.ok(prevRes.json.data.allowedPaymentMethods.includes('COD'));

    // 3. Place Express Buy Now COD Order
    const codCheckout = await apiReq(baseUrl, 'POST', '/v1/member/shop/checkout', memberToken, {
      fulfilmentMode: 'SELLER_SELF_DELIVERY',
      paymentMethod: 'COD',
      directItems: [{ variantId: variantB!.id, qty: 1 }],
      shippingAddress: {
        fullName: 'Flipkart Buyer',
        phone: '9876543210',
        line1: '221B Baker Street',
        city: 'Kolkata',
        pincode: '700001',
      },
    });
    assert.equal(codCheckout.status, 201);
    assert.equal(codCheckout.json.data.paymentMethod, 'COD');
    const codOrderId = codCheckout.json.data.orders[0].id;

    // Cart must still hold Variant A untouched!
    const cartAfterBuyNow = await apiReq(baseUrl, 'GET', '/v1/member/shop/cart', memberToken);
    assert.equal(cartAfterBuyNow.status, 200);
    assert.equal(cartAfterBuyNow.json.data.cart.items.length, 1);
    assert.equal(cartAfterBuyNow.json.data.cart.items[0].variantId, variantA!.id);

    // Seller can accept & pack the COD order directly
    const acceptCod = await apiReq(
      baseUrl,
      'POST',
      `/v1/owner/shop/orders/${codOrderId}/accept`,
      ownerToken
    );
    assert.equal(acceptCod.status, 200);
    assert.equal(acceptCod.json.data.order.status, 'SELLER_ACCEPTED');

    // 4. Place Express Buy Now Order via YOUPI_UPI & simulate signed RECONCILED webhook
    const youpiCheckout = await apiReq(baseUrl, 'POST', '/v1/member/shop/checkout', memberToken, {
      fulfilmentMode: 'SELLER_SELF_DELIVERY',
      paymentMethod: 'YOUPI_UPI',
      directItems: [{ variantId: variantB!.id, qty: 2 }],
      shippingAddress: {
        line1: '221B Baker Street',
        city: 'Kolkata',
        pincode: '700001',
      },
    });
    assert.equal(youpiCheckout.status, 201);
    assert.equal(youpiCheckout.json.data.paymentMethod, 'YOUPI_UPI');
    assert.ok(youpiCheckout.json.data.youpiSession?.youpiPaymentId);
    const youpiOrderId = youpiCheckout.json.data.orders[0].id;
    const youpiPaymentRecordId = youpiCheckout.json.data.paymentId;
    const youpiPaymentId = youpiCheckout.json.data.youpiSession.youpiPaymentId;

    const webhookPayload = JSON.stringify({
      event: 'RECONCILED',
      paymentId: youpiPaymentId,
      settlementState: 'RECONCILED',
      utr: '435198765432',
      deliveryId: `deliv-${crypto.randomUUID()}`,
    });
    const sig = `sha256=${crypto
      .createHmac('sha256', config.YOUPI_WEBHOOK_SECRET)
      .update(webhookPayload)
      .digest('hex')}`;

    const hookRes = await apiReq(
      baseUrl,
      'POST',
      '/v1/webhooks/youpi',
      undefined,
      JSON.parse(webhookPayload),
      { 'x-gateway-signature': sig }
    );
    assert.equal(hookRes.status, 200);
    assert.equal(hookRes.json.eventName, 'RECONCILED');
    assert.equal(hookRes.json.settlementState, 'RECONCILED');

    const [settledPayment] = await db
      .select()
      .from(marketplacePayments)
      .where(eq(marketplacePayments.id, youpiPaymentRecordId))
      .limit(1);
    assert.equal(settledPayment?.status, 'APPROVED');

    const [settledOrder] = await db
      .select()
      .from(marketplaceOrders)
      .where(eq(marketplaceOrders.id, youpiOrderId))
      .limit(1);
    assert.equal(settledOrder?.status, 'PAID');

    // Variant B had stock 10: 1 reserved for COD + 2 committed by YouPI = stock 8, reserved 1
    const [varBAfter] = await db
      .select()
      .from(marketplaceProductVariants)
      .where(eq(marketplaceProductVariants.id, variantB!.id))
      .limit(1);
    assert.equal(varBAfter?.stockQty, 8);
    assert.equal(varBAfter?.reservedQty, 1);

    console.log('✅ Flipkart-Style Express Buy Now, COD & YouPI Checkout E2E Test passed!');
  } finally {
    config.YOUPI_ENABLED = prevEnabled;
    config.YOUPI_MODE = prevMode;
    config.YOUPI_WEBHOOK_SECRET = prevSecret;
    await db.delete(youpiPaymentSessions).where(eq(youpiPaymentSessions.gymId, gymId)).catch(() => {});
    if (sellerIdCleanup) {
      await db.delete(marketplaceLedgerEntries).where(eq(marketplaceLedgerEntries.sellerId, sellerIdCleanup)).catch(() => {});
    }
    await db.delete(marketplaceOrders).where(eq(marketplaceOrders.gymId, gymId)).catch(() => {});
    await db.delete(marketplaceProducts).where(eq(marketplaceProducts.gymId, gymId)).catch(() => {});
    await db.delete(marketplaceSellers).where(eq(marketplaceSellers.gymId, gymId)).catch(() => {});
    await db.delete(gyms).where(eq(gyms.id, gymId)).catch(() => {});
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await closeCentralDatabasePool().catch(() => {});
    await closeDatabasePool().catch(() => {});
  }
}

run().catch((err) => {
  console.error('❌ Flipkart Checkout E2E Test failed:', err);
  process.exit(1);
});
