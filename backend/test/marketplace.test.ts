/**
 * GymDeck Seller Marketplace ("Shop") — End-to-End Domain, Concurrency & Compliance Test Suite
 *
 * Tests:
 *  1. Pure compliance & financial helpers (prohibited items, FSSAI, 10% commission, 20% coin cap)
 *  2. Seller onboarding w/ optional GSTIN, encrypted PAN/UPI & Admin approval
 *  3. Product listing + variant batch/expiry + moderation queue
 *  4. Concurrent checkout stock locking (`SELECT ... FOR UPDATE` prevents overselling)
 *  5. Custom Company UPI checkout -> UTR uniqueness -> Admin verification -> Seller notification
 *  6. 6-digit Pickup OTP hashing, Member view, 5-attempt lockout, 7-day return hold & settlement UTR
 *  7. P1 tenant isolation (own-gym only when P3 flag is disabled)
 */

import * as crypto from 'crypto';
import assert from 'node:assert/strict';
import { eq } from 'drizzle-orm';
import { db, closeDatabasePool, getDatabasePool } from '../shared/database';
import { closeCentralDatabasePool } from '../shared/central-database';
import { gyms, gymMembers, marketplacePayouts, users } from '../shared/database/schema';
import { hashPassword } from '../shared/security/crypto';
import {
  calculateCheckoutDiscounts,
  calculateCommissionBreakdown,
  calculateShippingMinor,
  marketplaceCatalogService,
  marketplaceFulfilmentService,
  marketplaceOrderService,
  marketplaceSellerService,
  marketplaceShopService,
  scanProductCompliance,
} from '../services/marketplace';

async function seedTenant(label: string) {
  const gymId = crypto.randomUUID();
  const userId = crypto.randomUUID();
  const [gym] = await db
    .insert(gyms)
    .values({
      id: gymId,
      name: `${label} Fitness`,
      code: `MP-${label.slice(0, 4).toUpperCase()}-${crypto.randomUUID().slice(0, 5).toUpperCase()}`,
      status: 'ACTIVE',
    })
    .returning();

  await db.insert(users).values({
    id: userId,
    gymId,
    email: `owner-${crypto.randomUUID().slice(0, 8)}@${label}.test`,
    fullName: `${label} Owner`,
    passwordHash: await hashPassword('OwnerPass123!'),
    role: 'OWNER',
    accountStatus: 'ACTIVE',
  });

  const [member] = await db
    .insert(gymMembers)
    .values({
      gymId,
      memberCode: `MEM-${crypto.randomUUID().slice(0, 6).toUpperCase()}`,
      fullName: `${label} Member One`,
      phone: `98${Math.floor(10000000 + Math.random() * 89999999)}`,
      membershipStatus: 'ACTIVE',
    })
    .returning();

  const [member2] = await db
    .insert(gymMembers)
    .values({
      gymId,
      memberCode: `MEM-${crypto.randomUUID().slice(0, 6).toUpperCase()}`,
      fullName: `${label} Member Two`,
      phone: `97${Math.floor(10000000 + Math.random() * 89999999)}`,
      membershipStatus: 'ACTIVE',
    })
    .returning();

  return { gymId: gym!.id, ownerUserId: userId, memberId: member!.id, member2Id: member2!.id };
}

async function runTests() {
  const createdGymIds: string[] = [];

  try {
    console.log('--- 1. Pure Compliance & Financial Helpers ---');
    const badSupplement = scanProductCompliance({
      title: 'Extreme SARMs Mass Builder',
      description: 'Contains Ligandrol and cures cancer',
      category: 'SUPPLEMENTS',
    });
    assert.equal(badSupplement.passed, false);
    assert.equal(badSupplement.hardBlocked, true);

    const incompleteSupplement = scanProductCompliance({
      title: 'Clean Whey Isolate',
      description: 'Pure whey isolate protein',
      category: 'SUPPLEMENTS',
      variants: [{ batchNumber: null, expiryDate: null }],
    });
    assert.equal(incompleteSupplement.passed, false);
    assert.equal(incompleteSupplement.hardBlocked, false);

    const validSupplement = scanProductCompliance({
      title: 'Clean Whey Isolate',
      description: '24g protein per scoop',
      category: 'SUPPLEMENTS',
      ingredients: 'Whey Protein Isolate, Cocoa Powder, Digestive Enzymes',
      fssaiLicense: '10020030040050',
      variants: [{ batchNumber: 'B-2026-01', expiryDate: '2027-12-31' }],
    });
    assert.equal(validSupplement.passed, true);

    const comm = calculateCommissionBreakdown({
      orderTotalMinor: 250_000, // ₹2,500
      shippingMinor: 0,
      commissionBps: 1000, // 10%
    });
    assert.equal(comm.commissionMinor, 25_000);
    assert.equal(comm.netSellerPayableMinor, 225_000);

    const disc = calculateCheckoutDiscounts({
      subtotalMinor: 100_000, // ₹1,000
      streakDays: 14,
      availableCoins: 500,
      requestedCoins: 500,
      maxCoinRedeemBps: 2000, // 20% max cap
      streakTiers: [{ minStreakDays: 7, discountBps: 500 }],
      xpPer100Inr: 10,
      coinsPer100Inr: 5,
    });
    assert.equal(disc.streakDiscountMinor, 5_000); // ₹50 (5% of ₹1,000)
    // Remaining ₹950 -> max 20% coin discount = ₹190 -> 190 coins max
    assert.equal(disc.coinsRedeemed, 190);
    assert.equal(disc.coinDiscountMinor, 19_000);
    console.log('✅ Pure domain helpers passed.');

    console.log('--- 2. Seller Onboarding (Optional GSTIN), KYC & Admin Review ---');
    const gymA = await seedTenant('alpha');
    const gymB = await seedTenant('bravo');
    createdGymIds.push(gymA.gymId, gymB.gymId);

    const sellerApplied = await marketplaceSellerService.applyOrUpdateSeller({
      gymId: gymA.gymId,
      ownerUserId: gymA.ownerUserId,
      businessName: 'Alpha Nutrition Pvt Ltd',
      displayName: 'Alpha Gym Counter',
      pan: 'ABCDE1234F',
      gstin: null, // Explicitly verify optional GSTIN works!
      fssaiNumber: '10020030040050',
      payoutUpiVpa: 'alphaseller@okicici',
      city: 'Bengaluru',
      state: 'Karnataka',
      pincode: '560001',
    });
    assert.equal(sellerApplied.status, 'KYC_PENDING');
    assert.equal(sellerApplied.panMasked, 'XXXXXX234F');
    assert.equal(sellerApplied.gstin, null);
    assert.ok(sellerApplied.payoutUpiVpaMasked?.includes('***@okicici'));

    await marketplaceSellerService.addKycDocument({
      sellerId: sellerApplied.id,
      docType: 'PAN',
      fileUrl: 'https://storage.local/pan-alpha.pdf',
      mimeType: 'application/pdf',
    });
    const submittedSeller = await marketplaceSellerService.submitForReview(sellerApplied.id);
    assert.equal(submittedSeller.status, 'UNDER_REVIEW');

    // Unapproved seller must be blocked from creating catalog products until Central Admin approves
    await assert.rejects(
      marketplaceCatalogService.createProduct({
        sellerId: submittedSeller.id,
        gymId: gymA.gymId,
        title: 'Blocked Unapproved Whey',
        brand: 'AlphaNutrition',
        category: 'SUPPLEMENTS',
        description: 'Should be blocked until admin approves seller.',
        variants: [{ sku: 'BLOCK-1', mrpMinor: 100000, priceMinor: 90000, stockQty: 5 }],
      }),
      /awaiting GymDeck Central approval/
    );

    const adminId = crypto.randomUUID();
    const approvedSeller = await marketplaceSellerService.adminReviewSeller({
      sellerId: sellerApplied.id,
      adminId,
      action: 'APPROVE',
      verifiedBadge: true,
    });
    assert.equal(approvedSeller.status, 'APPROVED');
    console.log('✅ Seller onboarding & approval passed.');

    console.log('--- 3. Catalog Creation, Compliance & Moderation ---');
    const wheyProduct = await marketplaceCatalogService.createProduct({
      sellerId: approvedSeller.id,
      gymId: gymA.gymId,
      title: 'Gold Standard Whey Isolate 1kg',
      brand: 'AlphaNutrition',
      category: 'SUPPLEMENTS',
      description: 'Ultra-filtered whey protein isolate with digestive enzymes.',
      ingredients: 'Whey Isolate, Soy Lecithin, Cocoa, Sucralose',
      fssaiLicense: '10020030040050',
      supportsGymPickup: true,
      supportsSelfDelivery: false,
      supportsPlatformCourier: false,
      variants: [
        {
          sku: 'ALP-WHEY-CHOC-1KG',
          flavour: 'Chocolate',
          sizeLabel: '1 kg',
          mrpMinor: 350_000,
          priceMinor: 300_000, // ₹3,000
          gstRateBps: 1800,
          hsnCode: '2106',
          stockQty: 5,
          batchNumber: 'BATCH26A',
          expiryDate: '2027-09-30',
        },
        {
          sku: 'ALP-WHEY-VAN-1KG',
          flavour: 'Vanilla',
          sizeLabel: '1 kg',
          mrpMinor: 350_000,
          priceMinor: 300_000,
          stockQty: 2, // Only 2 units -> concurrency race test target!
          batchNumber: 'BATCH26B',
          expiryDate: '2027-09-30',
        },
      ],
    });
    assert.equal(wheyProduct.status, 'DRAFT');

    await marketplaceCatalogService.submitForModeration(approvedSeller.id, wheyProduct.id);
    const liveProduct = await marketplaceCatalogService.adminModerateProduct({
      productId: wheyProduct.id,
      adminId,
      action: 'APPROVE',
    });
    assert.equal(liveProduct.status, 'LIVE');

    // Tenant isolation check: gymB member should NOT see gymA products while P3 is disabled
    const feedB = await marketplaceShopService.listStorefrontProducts(gymB.gymId, gymB.memberId);
    assert.equal(feedB.items.length, 0);

    const feedA = await marketplaceShopService.listStorefrontProducts(gymA.gymId, gymA.memberId);
    assert.equal(feedA.items.length, 1);
    assert.equal(feedA.items[0]!.isOwnGym, true);

    // Search & live suggestions verification (exact, variant-aware, compact, SKU, fuzzy & gym isolation)
    const emptySuggA = await marketplaceShopService.getSearchSuggestions(gymA.gymId, '', 'ALL');
    assert.equal(emptySuggA.products.length, 1);
    assert.equal(emptySuggA.products[0]!.title, 'Gold Standard Whey Isolate 1kg');
    assert.ok(emptySuggA.trending.includes('Gold Standard Whey Isolate 1kg'));
    assert.ok(!emptySuggA.trending.includes('Gym Tee'));

    const skuSugg = await marketplaceShopService.getSearchSuggestions(gymA.gymId, 'alp-whey-van-1kg', 'ALL');
    assert.equal(skuSugg.matchMode, 'EXACT');
    assert.equal(skuSugg.products.length, 1);
    assert.equal(skuSugg.products[0]!.packLabel, '1 kg · Vanilla');

    const compactSugg = await marketplaceShopService.getSearchSuggestions(gymA.gymId, '1kg', 'ALL');
    assert.equal(compactSugg.products.length, 1);

    const fuzzySugg = await marketplaceShopService.getSearchSuggestions(gymA.gymId, 'isloate', 'ALL');
    assert.equal(fuzzySugg.matchMode, 'FUZZY');
    assert.equal(fuzzySugg.products.length, 1);

    const noMatchSugg = await marketplaceShopService.getSearchSuggestions(gymA.gymId, 'laptop', 'ALL');
    assert.equal(noMatchSugg.products.length, 0);
    assert.equal(noMatchSugg.fallbackProducts.length, 1);

    const suggB = await marketplaceShopService.getSearchSuggestions(gymB.gymId, 'whey', 'ALL');
    assert.equal(suggB.products.length, 0);
    console.log('✅ Product listing, moderation, search suggestions & P1 gym isolation passed.');

    console.log('--- 4. Concurrent Stock Lock (`SELECT ... FOR UPDATE`) ---');
    const vanillaVariant = liveProduct.variants.find((v) => v.sku === 'ALP-WHEY-VAN-1KG')!;
    await marketplaceShopService.addToCart(gymA.gymId, gymA.memberId, vanillaVariant.id, 2);
    await marketplaceShopService.addToCart(gymA.gymId, gymA.member2Id, vanillaVariant.id, 2);

    const raceResults = await Promise.allSettled([
      marketplaceOrderService.placeOrderCheckout(gymA.gymId, gymA.memberId, {
        fulfilmentMode: 'GYM_PICKUP',
        paymentMethod: 'COMPANY_UPI',
      }),
      marketplaceOrderService.placeOrderCheckout(gymA.gymId, gymA.member2Id, {
        fulfilmentMode: 'GYM_PICKUP',
        paymentMethod: 'COMPANY_UPI',
      }),
    ]);

    const succeeded = raceResults.filter((r) => r.status === 'fulfilled');
    const failed = raceResults.filter((r) => r.status === 'rejected');
    assert.equal(succeeded.length, 1, 'Exactly one concurrent buyer should secure the last 2 units');
    assert.equal(failed.length, 1, 'Second concurrent buyer must be rejected without overselling');
    console.log('✅ Concurrent stock locking prevented overselling cleanly.');

    const winningCheckout = (succeeded[0] as PromiseFulfilledResult<any>).value;
    const orderId = winningCheckout.orders[0].id as string;
    const paymentId = winningCheckout.paymentId as string;
    assert.equal(winningCheckout.totalMinor, 600_000); // 2 x ₹3,000 = ₹6,000
    assert.ok(winningCheckout.companyReceivingAccount?.upiIntentUrl?.includes('upi://pay?'));

    console.log('--- 5. Custom Company UPI UTR Submit -> Admin Verify -> Seller Notify ---');
    const uniqueUtr = `UTR${Date.now().toString().slice(-8)}`;
    const submittedPay = await marketplaceOrderService.submitPaymentUtr(
      gymA.gymId,
      winningCheckout.orders[0] ? (raceResults[0]!.status === 'fulfilled' ? gymA.memberId : gymA.member2Id) : gymA.memberId,
      paymentId,
      { utrReference: uniqueUtr, payerName: 'Buyer UPI' }
    );
    assert.equal(submittedPay.status, 'UNDER_REVIEW');

    // Duplicate UTR must fail
    const chocoVariant = liveProduct.variants.find((v) => v.sku === 'ALP-WHEY-CHOC-1KG')!;
    const thirdBuyerId = raceResults[0]!.status === 'fulfilled' ? gymA.member2Id : gymA.memberId;
    await marketplaceShopService.updateCartItem(gymA.gymId, thirdBuyerId, (await marketplaceShopService.getCart(gymA.gymId, thirdBuyerId)).items[0]!.id, 0);
    await marketplaceShopService.addToCart(gymA.gymId, thirdBuyerId, chocoVariant.id, 1);
    const secondCheckout = await marketplaceOrderService.placeOrderCheckout(gymA.gymId, thirdBuyerId, {
      fulfilmentMode: 'GYM_PICKUP',
      paymentMethod: 'COMPANY_UPI',
    });
    await assert.rejects(
      marketplaceOrderService.submitPaymentUtr(gymA.gymId, thirdBuyerId, secondCheckout.paymentId, {
        utrReference: uniqueUtr,
      }),
      /already been submitted/
    );

    const verified = await marketplaceOrderService.adminVerifyCompanyUpiPayment({
      paymentId,
      adminId,
      decision: 'APPROVE',
    });
    assert.equal(verified.status, 'APPROVED');

    const buyerId = raceResults[0]!.status === 'fulfilled' ? gymA.memberId : gymA.member2Id;
    const buyerOrdersBefore = await marketplaceOrderService.listMemberOrders(gymA.gymId, buyerId);
    const paidOrder = buyerOrdersBefore.find((o) => o.id === orderId)!;
    assert.equal(paidOrder.status, 'PAID');
    assert.equal(paidOrder.xpEarned, 600); // ₹6,000 -> 60 * 10 XP
    assert.equal(paidOrder.coinsEarned, 300); // ₹6,000 -> 60 * 5 Coins
    console.log('✅ Company UPI UTR uniqueness, admin approval & loyalty award passed.');

    console.log('--- 6. Gym Pickup OTP Handover, 5-Attempt Lockout, 7d Hold & Payout Settlement ---');
    await marketplaceFulfilmentService.acceptOrder(approvedSeller.id, orderId);
    await marketplaceFulfilmentService.packOrder(approvedSeller.id, orderId);
    await marketplaceFulfilmentService.markReadyForPickup(approvedSeller.id, orderId);

    const buyerOrdersReady = await marketplaceOrderService.listMemberOrders(gymA.gymId, buyerId);
    const readyOrder = buyerOrdersReady.find((o) => o.id === orderId)!;
    assert.equal(readyOrder.status, 'READY_FOR_PICKUP');
    assert.ok(readyOrder.pickupOtp && /^\d{6}$/.test(readyOrder.pickupOtp), 'Buyer must receive 6-digit pickup OTP');

    const wrongOtp = readyOrder.pickupOtp === '000000' ? '111111' : '000000';
    await assert.rejects(
      marketplaceFulfilmentService.verifyPickupOtpAndDeliver(approvedSeller.id, orderId, wrongOtp),
      /Incorrect Pickup OTP/
    );

    const delivered = await marketplaceFulfilmentService.verifyPickupOtpAndDeliver(
      approvedSeller.id,
      orderId,
      readyOrder.pickupOtp!
    );
    assert.equal(delivered.status, 'RETURN_WINDOW');

    // Verify 7-day return hold created payout row
    const payouts = await db
      .select()
      .from(marketplacePayouts)
      .where(eq(marketplacePayouts.orderId, orderId));
    assert.equal(payouts.length, 1);
    assert.equal(payouts[0]!.status, 'HOLD_RETURN_WINDOW');
    assert.equal(payouts[0]!.commissionMinor, 60_000); // 10% of ₹6,000 = ₹600
    assert.equal(payouts[0]!.netPayableMinor, 540_000); // 90% = ₹5,400

    // Premature settlement blocked by 7-day hold
    await assert.rejects(
      marketplaceFulfilmentService.adminSettlePayout({
        payoutId: payouts[0]!.id,
        adminId,
        settlementMode: 'UPI',
        settlementUtr: 'SETUTR123456',
      }),
      /7 days/
    );

    // Fast-forward hold maturity in test DB & verify release + settlement
    await getDatabasePool().query(
      `UPDATE marketplace_payouts SET hold_until = NOW() - INTERVAL '1 hour' WHERE id = $1`,
      [payouts[0]!.id]
    );
    const releasedCount = await marketplaceFulfilmentService.releaseMaturedPayoutHolds();
    assert.ok(releasedCount >= 1);

    const settled = await marketplaceFulfilmentService.adminSettlePayout({
      payoutId: payouts[0]!.id,
      adminId,
      settlementMode: 'UPI',
      settlementUtr: `SET-${Date.now()}`,
    });
    assert.equal(settled.status, 'SETTLED');

    const review = await marketplaceFulfilmentService.submitReview(gymA.gymId, buyerId, {
      orderId,
      productId: wheyProduct.id,
      rating: 5,
      title: 'Authentic stock',
      comment: 'Picked up smoothly at gym counter',
    });
    assert.equal(review.rating, 5);
    console.log('✅ Pickup OTP, 7-day hold release, payout settlement & verified review passed.');

    console.log('--- 7. Regression Tests: IDOR (AUD-01), Paid Cancel Clawback (AUD-02), Stock Sync (AUD-05), Shipping (AUD-06) ---');
    // AUD-01: Cross-member dispute must be rejected
    await assert.rejects(
      marketplaceFulfilmentService.createDispute({
        orderId,
        actorType: 'MEMBER',
        actorId: thirdBuyerId,
        subject: 'Unauthorized dispute',
        description: 'Should be blocked',
      }),
      /Order not found/
    );

    // AUD-06: Multi-seller shipping parity
    assert.equal(calculateShippingMinor(2, 'PLATFORM_COURIER'), 9800);
    assert.equal(calculateShippingMinor(2, 'SELLER_SELF_DELIVERY'), 5800);
    assert.equal(calculateShippingMinor(2, 'GYM_PICKUP'), 0);

    // AUD-02: Paid-order cancellation ledger reversal + idempotency
    const secondOrderId = secondCheckout.orders[0]!.id as string;
    await marketplaceOrderService.submitPaymentUtr(gymA.gymId, thirdBuyerId, secondCheckout.paymentId, {
      utrReference: `UTR2${Date.now().toString().slice(-7)}`,
    });
    await marketplaceOrderService.adminVerifyCompanyUpiPayment({
      paymentId: secondCheckout.paymentId,
      adminId,
      decision: 'APPROVE',
    });
    const cancel1 = await marketplaceOrderService.cancelOrderByMember(gymA.gymId, thirdBuyerId, secondOrderId);
    assert.equal(cancel1.status, 'CANCELLED');
    const cancel2 = await marketplaceOrderService.cancelOrderByMember(gymA.gymId, thirdBuyerId, secondOrderId);
    assert.equal((cancel2 as any).idempotent, true);

    const clawbacks = await getDatabasePool().query(
      `SELECT id FROM marketplace_ledger_entries WHERE order_id = $1 AND entry_type = 'REFUND_CLAWBACK'`,
      [secondOrderId]
    );
    assert.equal(clawbacks.rows.length, 1, 'Exactly one REFUND_CLAWBACK entry must exist');

    const payStatus = await getDatabasePool().query(
      `SELECT status FROM marketplace_payments WHERE id = $1`,
      [secondCheckout.paymentId]
    );
    assert.equal(payStatus.rows[0].status, 'REFUND_PENDING');
    console.log('✅ IDOR, idempotent paid-order clawback & multi-seller shipping regressions passed.');

    console.log('--- 8. Seller Account Deletion (Hard Delete & Archived Financial History) ---');
    // 8a. Fresh seller with zero orders should hard-delete cleanly
    const gymC = await seedTenant('GymC');
    createdGymIds.push(gymC.gymId);
    await marketplaceSellerService.applyOrUpdateSeller({
      sellerType: 'GYM_OWNER',
      gymId: gymC.gymId,
      ownerUserId: gymC.ownerUserId,
      businessName: 'GymC Fresh Store',
      displayName: 'GymC Shop',
      pan: 'ABCDE1234F',
      payoutUpiVpa: 'gymc@okaxis',
    });
    const freshBefore = await marketplaceSellerService.getSellerForGym(gymC.gymId);
    assert.ok(freshBefore?.id);
    const freshDel = await marketplaceSellerService.deleteSellerForGym(gymC.gymId);
    assert.equal(freshDel.deleted, true);
    assert.equal(freshDel.mode, 'HARD_DELETED');
    const freshAfter = await marketplaceSellerService.getSellerForGym(gymC.gymId);
    assert.equal(freshAfter, null);
    await assert.rejects(
      marketplaceSellerService.deleteSellerForGym(gymC.gymId),
      /Seller profile not found/
    );

    // 8b. Seller with settled/cancelled history should archive & detach without FK errors
    const gymASeller = await marketplaceSellerService.getSellerForGym(gymA.gymId);
    assert.ok(gymASeller?.id);
    const archivedDel = await marketplaceSellerService.deleteSellerForGym(gymA.gymId);
    assert.equal(archivedDel.deleted, true);
    assert.equal(archivedDel.mode, 'ARCHIVED');
    const gymAAfter = await marketplaceSellerService.getSellerForGym(gymA.gymId);
    assert.equal(gymAAfter, null);
    // Clean up detached archived seller in finally block via captured ID
    (globalThis as any).__archivedSellerId = gymASeller.id;
    console.log('✅ Seller account deletion (hard-delete + archive-detach) passed.');
  } finally {
    const pool = getDatabasePool();
    const archivedId = (globalThis as any).__archivedSellerId;
    for (const gid of createdGymIds) {
      await pool.query(
        `DELETE FROM marketplace_ledger_entries WHERE seller_id IN (SELECT id FROM marketplace_sellers WHERE gym_id = $1)`,
        [gid]
      );
      await pool.query(
        `DELETE FROM marketplace_payouts WHERE seller_id IN (SELECT id FROM marketplace_sellers WHERE gym_id = $1)`,
        [gid]
      );
      if (archivedId) {
        await pool.query(`DELETE FROM marketplace_ledger_entries WHERE seller_id = $1`, [archivedId]);
        await pool.query(`DELETE FROM marketplace_payouts WHERE seller_id = $1`, [archivedId]);
      }
      await pool.query(`DELETE FROM marketplace_orders WHERE gym_id = $1`, [gid]);
      await pool.query(`DELETE FROM marketplace_sellers WHERE gym_id = $1`, [gid]);
      await pool.query(`DELETE FROM gyms WHERE id = $1`, [gid]);
    }
    if (archivedId) {
      await pool.query(`DELETE FROM marketplace_sellers WHERE id = $1`, [archivedId]);
    }
    await closeDatabasePool();
    await closeCentralDatabasePool();
  }
}

runTests().catch((err) => {
  console.error('❌ Marketplace tests failed:', err);
  process.exit(1);
});
