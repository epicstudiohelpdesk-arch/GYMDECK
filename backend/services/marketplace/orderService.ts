/**
 * GymDeck Marketplace — Atomic Checkout, Stock Reservations, Company UPI UTR Verification & Orders
 */

import * as crypto from 'crypto';
import { PoolClient } from 'pg';
import { and, desc, eq, inArray } from 'drizzle-orm';
import { db, getDatabasePool } from '../../shared/database';
import {
  gymMembers,
  marketplaceCartItems,
  marketplaceCarts,
  marketplaceOrderItems,
  marketplaceOrders,
  marketplacePayments,
  marketplaceSellers,
  marketplaceShipments,
} from '../../shared/database/schema';
import { AppError } from '../../shared/errors';
import {
  getActiveCommissionPolicy,
  getEffectiveFeatureFlags,
  getPrimaryCompanyUpiAccount,
} from './governanceClient';
import { marketplaceShopService } from './shopService';
import {
  buildCompanyUpiIntent,
  calculateCheckoutDiscounts,
  calculateCommissionBreakdown,
  calculateShippingMinor,
  FulfilmentMode,
  generateOrderNumber,
  MarketplacePaymentMethod,
  UTR_RE,
} from './types';
import { dashboardService } from '../member/dashboardService';
import { emitMarketplaceNotification } from './notificationHelper';
import {
  invalidateMarketplaceCatalogCaches,
  marketplaceRealtimeHub,
} from './cacheAndEvents';
import { decryptField } from '../../shared/security/fieldEncryption';
import { config } from '../../shared/config';

export interface CheckoutPlaceOrderInput {
  fulfilmentMode: FulfilmentMode;
  paymentMethod: MarketplacePaymentMethod;
  redeemCoins?: number;
  directItems?: Array<{ variantId: string; qty: number }>;
  shippingAddress?: {
    fullName?: string;
    phone?: string;
    line1?: string;
    line2?: string;
    city?: string;
    state?: string;
    pincode?: string;
    landmark?: string;
  };
  notes?: string;
}

export class MarketplaceOrderService {
  /**
   * Release expired inventory holds cleanly inside/outside checkout so abandoned
   * carts never block real buyers indefinitely.
   */
  async releaseExpiredReservations(): Promise<number> {
    const pool = getDatabasePool();
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const expired = await client.query<{ id: string; variant_id: string; qty: number }>(
        `SELECT id, variant_id, qty
         FROM marketplace_inventory_reservations
         WHERE status IN ('HELD', 'VERIFICATION_HOLD')
           AND expires_at < NOW()
         FOR UPDATE SKIP LOCKED`
      );

      for (const row of expired.rows) {
        await client.query(
          `UPDATE marketplace_inventory_reservations
           SET status = 'EXPIRED', updated_at = NOW()
           WHERE id = $1`,
          [row.id]
        );
        await client.query(
          `UPDATE marketplace_product_variants
           SET reserved_qty = GREATEST(0, reserved_qty - $2), updated_at = NOW()
           WHERE id = $1`,
          [row.variant_id, row.qty]
        );
      }

      await client.query('COMMIT');
      return expired.rows.length;
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  /**
   * Transactional Checkout:
   * 1. Sweeps expired holds.
   * 2. Locks selected SKU variants with `SELECT ... FOR UPDATE` in sorted ID order (deadlock-safe).
   * 3. Splits multi-seller carts into one `marketplace_orders` row per seller under one `checkout_group_id`.
   * 4. Creates `marketplace_payments` (either `AWAITING_UTR` with Company UPI/Bank instructions or `AWAITING_COUNTER` / `PLACED`).
   */
  async placeOrderCheckout(gymId: string, memberId: string, input: CheckoutPlaceOrderInput) {
    const flags = await getEffectiveFeatureFlags(gymId);
    if (!flags.phaseP1Enabled) {
      throw AppError.forbidden('Marketplace shop is currently disabled for this gym.');
    }
    if (
      (input.paymentMethod === 'COMPANY_UPI' || input.paymentMethod === 'COMPANY_BANK_TRANSFER') &&
      !flags.phaseP2Enabled
    ) {
      throw AppError.forbidden('Company UPI / Bank checkout is not enabled for this gym yet.');
    }
    if (input.fulfilmentMode === 'PLATFORM_COURIER' && !flags.allowPlatformCourier) {
      throw AppError.forbidden('Platform courier delivery is not enabled yet.');
    }
    if (input.fulfilmentMode === 'SELLER_SELF_DELIVERY' && !flags.phaseP2Enabled) {
      throw AppError.forbidden('Seller self-delivery is not enabled for this gym yet.');
    }
    if (
      input.paymentMethod === 'PAY_AT_COUNTER' &&
      input.fulfilmentMode !== 'GYM_PICKUP'
    ) {
      throw AppError.validation('Pay at Counter is only valid for Gym Pickup orders.');
    }
    if (
      input.paymentMethod === 'COD' &&
      input.fulfilmentMode === 'GYM_PICKUP'
    ) {
      throw AppError.validation('Cash on Delivery is for doorstep delivery. Use Pay at Counter for Gym Pickup.');
    }
    if (input.paymentMethod === 'YOUPI_UPI' && !config.YOUPI_ENABLED) {
      throw AppError.forbidden('YouPI Instant UPI is currently disabled.');
    }

    await this.releaseExpiredReservations();

    const [member] = await db
      .select()
      .from(gymMembers)
      .where(and(eq(gymMembers.id, memberId), eq(gymMembers.gymId, gymId)))
      .limit(1);
    if (!member) throw AppError.notFound('Member record not found for gym.');

    let activeCartId: string | null = null;
    const qtyByVariant = new Map<string, number>();

    if (input.directItems && input.directItems.length > 0) {
      for (const item of input.directItems) {
        if (!Number.isInteger(item.qty) || item.qty < 1 || item.qty > 20) {
          throw AppError.validation('Quantity must be between 1 and 20.');
        }
        qtyByVariant.set(item.variantId, (qtyByVariant.get(item.variantId) || 0) + item.qty);
      }
    } else {
      const [activeCart] = await db
        .select()
        .from(marketplaceCarts)
        .where(
          and(
            eq(marketplaceCarts.gymId, gymId),
            eq(marketplaceCarts.memberId, memberId),
            eq(marketplaceCarts.status, 'ACTIVE')
          )
        )
        .limit(1);
      if (!activeCart) throw AppError.validation('Cart is empty.');

      const cartItems = await db
        .select()
        .from(marketplaceCartItems)
        .where(eq(marketplaceCartItems.cartId, activeCart.id));
      if (cartItems.length === 0) throw AppError.validation('Cart is empty.');
      activeCartId = activeCart.id;
      for (const ci of cartItems) {
        qtyByVariant.set(ci.variantId, (qtyByVariant.get(ci.variantId) || 0) + ci.qty);
      }
    }

    if (
      (input.fulfilmentMode === 'SELLER_SELF_DELIVERY' ||
        input.fulfilmentMode === 'PLATFORM_COURIER') &&
      (!input.shippingAddress?.line1 || !input.shippingAddress?.pincode)
    ) {
      throw AppError.validation('Delivery address (line1 & pincode) is required for delivery orders.');
    }

    const loyaltyBal = await marketplaceShopService.getMemberCoinAndXpBalance(gymId, memberId);
    const loyaltyRule = await marketplaceShopService.getEffectiveLoyaltyRule(gymId);
    const commissionPolicy = await getActiveCommissionPolicy();
    const companyUpi = await getPrimaryCompanyUpiAccount();

    let streakDays = 0;
    try {
      const dash = await dashboardService.getDashboardData(gymId, memberId);
      streakDays = dash.attendanceSummary?.streakDays || 0;
    } catch {
      streakDays = 0;
    }

    const sortedVariantIds = Array.from(qtyByVariant.keys()).sort();

    const checkoutGroupId = crypto.randomUUID();
    const pool = getDatabasePool();
    const client = await pool.connect();

    const sellerNotifications: Array<{
      sellerGymId: string | null;
      ownerUserId: string | null;
      orderId: string;
      orderNumber: string;
      totalMinor: number;
    }> = [];

    try {
      await client.query('BEGIN');

      // Row-lock variants in deterministic ID order to prevent concurrent overselling or deadlocks
      const lockedVariantsRes = await client.query<{
        id: string;
        product_id: string;
        sku: string;
        flavour: string | null;
        size_label: string | null;
        price_minor: string;
        gst_rate_bps: number;
        hsn_code: string | null;
        stock_qty: number;
        reserved_qty: number;
        title: string;
        product_status: string;
        seller_id: string;
        seller_status: string;
        seller_gym_id: string | null;
        owner_user_id: string | null;
        commission_bps_override: number | null;
        supports_gym_pickup: boolean;
        supports_self_delivery: boolean;
        supports_platform_courier: boolean;
      }>(
        `SELECT v.id, v.product_id, v.sku, v.flavour, v.size_label, v.price_minor,
                v.gst_rate_bps, v.hsn_code, v.stock_qty, v.reserved_qty,
                p.title, p.status AS product_status, p.seller_id,
                p.supports_gym_pickup, p.supports_self_delivery, p.supports_platform_courier,
                s.status AS seller_status, s.gym_id AS seller_gym_id, s.owner_user_id,
                s.commission_bps_override
         FROM marketplace_product_variants v
         INNER JOIN marketplace_products p ON p.id = v.product_id
         INNER JOIN marketplace_sellers s ON s.id = p.seller_id
         WHERE v.id = ANY($1::uuid[])
         ORDER BY v.id ASC
         FOR UPDATE OF v`,
        [sortedVariantIds]
      );

      if (lockedVariantsRes.rows.length !== sortedVariantIds.length) {
        throw AppError.notFound('One or more cart items are no longer available.');
      }

      // Validate stock & group items by seller_id
      const itemsBySeller = new Map<string, typeof lockedVariantsRes.rows>();
      let grandSubtotalMinor = 0;

      for (const row of lockedVariantsRes.rows) {
        const qty = qtyByVariant.get(row.id) || 0;
        if (row.seller_status !== 'APPROVED' || row.product_status !== 'LIVE') {
          throw AppError.conflict(`"${row.title}" is no longer live in the marketplace.`);
        }
        if (input.fulfilmentMode === 'GYM_PICKUP' && (!row.supports_gym_pickup || row.seller_gym_id !== gymId)) {
          throw AppError.validation(`"${row.title}" is not eligible for local pickup at your gym.`);
        }
        const available = row.stock_qty - row.reserved_qty;
        if (available < qty) {
          throw AppError.conflict(
            `Insufficient stock for "${row.title}" (${row.sku}): requested ${qty}, available ${available}.`
          );
        }
        grandSubtotalMinor += Number(row.price_minor) * qty;
        const arr = itemsBySeller.get(row.seller_id) || [];
        arr.push(row);
        itemsBySeller.set(row.seller_id, arr);
      }

      const globalDiscounts = calculateCheckoutDiscounts({
        subtotalMinor: grandSubtotalMinor,
        streakDays,
        availableCoins: loyaltyBal.coinBalance,
        requestedCoins: input.redeemCoins || 0,
        maxCoinRedeemBps: loyaltyRule.maxCoinRedeemBps,
        streakTiers: loyaltyRule.streakDiscountTiersJson || [],
        xpPer100Inr: loyaltyRule.xpPer100Inr,
        coinsPer100Inr: loyaltyRule.coinsPer100Inr,
      });

      const reservationMinutes =
        input.paymentMethod === 'PAY_AT_COUNTER' || input.paymentMethod === 'COD'
          ? 60 * 24
          : 30;
      const holdExpiresAt = new Date(Date.now() + reservationMinutes * 60 * 1000);

      let totalPayableAcrossOrders = 0;
      const createdOrders: Array<{ id: string; orderNumber: string; totalMinor: number; sellerId: string }> = [];

      // Distribute coins/discounts proportionally across seller orders
      let remainingCoins = globalDiscounts.coinsRedeemed;
      const sellerEntries = Array.from(itemsBySeller.entries());

      for (let idx = 0; idx < sellerEntries.length; idx++) {
        const [sellerId, rows] = sellerEntries[idx]!;
        const isLast = idx === sellerEntries.length - 1;
        const sellerSubtotal = rows.reduce(
          (sum, r) => sum + Number(r.price_minor) * (qtyByVariant.get(r.id) || 0),
          0
        );
        const ratio = grandSubtotalMinor > 0 ? sellerSubtotal / grandSubtotalMinor : 0;
        const streakDisc = Math.round(globalDiscounts.streakDiscountMinor * ratio);
        const coinsForOrder = isLast
          ? remainingCoins
          : Math.min(remainingCoins, Math.round(globalDiscounts.coinsRedeemed * ratio));
        remainingCoins -= coinsForOrder;
        const coinDisc = coinsForOrder * 100;

        const shippingMinor = calculateShippingMinor(1, input.fulfilmentMode);

        const totalMinor = Math.max(100, sellerSubtotal - streakDisc - coinDisc + shippingMinor);
        totalPayableAcrossOrders += totalMinor;

        const gstTotalMinor = rows.reduce((sum, r) => {
          const lineGross = Number(r.price_minor) * (qtyByVariant.get(r.id) || 0);
          // Tax-inclusive MRP calculation: tax = gross * rate / (10000 + rate)
          return sum + Math.round((lineGross * r.gst_rate_bps) / (10_000 + r.gst_rate_bps));
        }, 0);

        const sellerCommissionBps =
          rows[0]?.commission_bps_override ?? commissionPolicy.defaultCommissionBps;
        const commission = calculateCommissionBreakdown({
          orderTotalMinor: totalMinor,
          shippingMinor,
          commissionBps: sellerCommissionBps,
          enforceTcs: commissionPolicy.enforceTcs,
          tcsBps: commissionPolicy.gstTcsBps,
        });

        const orderUnitsOf100 = Math.floor(Math.max(0, totalMinor - shippingMinor) / 10_000);
        const xpEarned = orderUnitsOf100 * loyaltyRule.xpPer100Inr;
        const coinsEarned = orderUnitsOf100 * loyaltyRule.coinsPer100Inr;
        const orderNumber = generateOrderNumber();

        const orderRes = await client.query<{ id: string }>(
          `INSERT INTO marketplace_orders (
             order_number, checkout_group_id, gym_id, member_id, seller_id,
             fulfilment_mode, payment_method, status,
             subtotal_minor, discount_minor, shipping_minor, gst_total_minor, total_minor,
             coins_redeemed, coin_discount_minor, streak_discount_minor,
             xp_earned, coins_earned,
             commission_bps, commission_minor, net_seller_payable_minor,
             buyer_name, buyer_phone, shipping_address_json
           ) VALUES (
             $1, $2, $3, $4, $5, $6, $7, 'PLACED',
             $8, $9, $10, $11, $12,
             $13, $14, $15,
             $16, $17,
             $18, $19, $20,
             $21, $22, $23
           ) RETURNING id`,
          [
            orderNumber,
            checkoutGroupId,
            gymId,
            memberId,
            sellerId,
            input.fulfilmentMode,
            input.paymentMethod,
            sellerSubtotal,
            streakDisc + coinDisc,
            shippingMinor,
            gstTotalMinor,
            totalMinor,
            coinsForOrder,
            coinDisc,
            streakDisc,
            xpEarned,
            coinsEarned,
            sellerCommissionBps,
            commission.commissionMinor,
            commission.netSellerPayableMinor,
            member.fullName && input.shippingAddress?.fullName
              ? input.shippingAddress.fullName.trim()
              : member.fullName,
            input.shippingAddress?.phone?.trim() || member.phone,
            JSON.stringify(input.shippingAddress || {}),
          ]
        );
        const orderId = orderRes.rows[0]!.id;

        for (const r of rows) {
          const qty = qtyByVariant.get(r.id)!;
          const unitPrice = Number(r.price_minor);
          const lineTotal = unitPrice * qty;
          const taxMinor = Math.round((lineTotal * r.gst_rate_bps) / (10_000 + r.gst_rate_bps));
          const labelParts = [r.flavour, r.size_label].filter(Boolean);

          await client.query(
            `INSERT INTO marketplace_order_items (
               order_id, product_id, variant_id, title_snapshot, sku_snapshot,
               variant_label_snapshot, hsn_snapshot, gst_rate_bps_snapshot,
               qty, unit_price_minor, tax_minor, line_total_minor
             ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12)`,
            [
              orderId,
              r.product_id,
              r.id,
              r.title,
              r.sku,
              labelParts.join(' · ') || null,
              r.hsn_code,
              r.gst_rate_bps,
              qty,
              unitPrice,
              taxMinor,
              lineTotal,
            ]
          );

          await client.query(
            `UPDATE marketplace_product_variants
             SET reserved_qty = reserved_qty + $2, updated_at = NOW()
             WHERE id = $1`,
            [r.id, qty]
          );

          await client.query(
            `INSERT INTO marketplace_inventory_reservations (
               variant_id, order_id, member_id, qty, status, expires_at
             ) VALUES ($1, $2, $3, $4, 'HELD', $5)`,
            [r.id, orderId, memberId, qty, holdExpiresAt]
          );
        }

        await client.query(
          `INSERT INTO marketplace_shipments (order_id, fulfilment_mode, provider, status)
           VALUES ($1, $2, $3, 'CREATED')`,
          [
            orderId,
            input.fulfilmentMode,
            input.fulfilmentMode === 'GYM_PICKUP'
              ? 'GYM_COUNTER'
              : input.fulfilmentMode === 'SELLER_SELF_DELIVERY'
                ? 'SELLER_OWN'
                : 'SHIPROCKET',
          ]
        );

        if (coinsForOrder > 0) {
          await client.query(
            `INSERT INTO marketplace_coin_ledger (gym_id, member_id, order_id, entry_type, coins_delta, reason)
             VALUES ($1, $2, $3, 'REDEEMED', $4, $5)`,
            [gymId, memberId, orderId, -coinsForOrder, `Redeemed on order ${orderNumber}`]
          );
        }

        createdOrders.push({ id: orderId, orderNumber, totalMinor, sellerId });
        sellerNotifications.push({
          sellerGymId: rows[0]!.seller_gym_id,
          ownerUserId: rows[0]!.owner_user_id,
          orderId,
          orderNumber,
          totalMinor,
        });
      }

      const usesCompanyUpiAccount =
        input.paymentMethod === 'COMPANY_UPI' || input.paymentMethod === 'COMPANY_BANK_TRANSFER';

      const paymentRes = await client.query<{ id: string }>(
        `INSERT INTO marketplace_payments (
           checkout_group_id, member_id, gym_id, payment_method,
           company_account_id, company_upi_vpa_snapshot, amount_minor, status
         ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
         RETURNING id`,
        [
          checkoutGroupId,
          memberId,
          gymId,
          input.paymentMethod,
          usesCompanyUpiAccount ? companyUpi.id : null,
          usesCompanyUpiAccount ? companyUpi.upiVpa : null,
          totalPayableAcrossOrders,
          'AWAITING_UTR',
        ]
      );

      // AUD-05: Synchronize product OUT_OF_STOCK status when all variants reach 0 availability
      const affectedProductIds = Array.from(
        new Set(lockedVariantsRes.rows.map((r) => r.product_id))
      );
      for (const pid of affectedProductIds) {
        await this.syncProductAvailabilityTx(client, pid);
      }

      // Clear cart items only when checking out from active cart (Buy Now leaves cart untouched)
      if (activeCartId) {
        await client.query(`DELETE FROM marketplace_cart_items WHERE cart_id = $1`, [activeCartId]);
      }

      await client.query('COMMIT');

      // Notify sellers immediately on every new order
      for (const s of sellerNotifications) {
        const isCounter = input.paymentMethod === 'PAY_AT_COUNTER';
        const isCod = input.paymentMethod === 'COD';
        const methodLabel = isCounter
          ? 'Pay at Counter'
          : isCod
            ? 'Cash on Delivery'
            : input.paymentMethod === 'YOUPI_UPI'
              ? 'YouPI Instant UPI'
              : 'Company UPI / Bank';
        await emitMarketplaceNotification({
          gymId: s.sellerGymId || gymId,
          recipientType: 'OWNER',
          recipientId: s.ownerUserId,
          type: isCounter ? 'MARKETPLACE_COUNTER_ORDER_PLACED' : 'MARKETPLACE_NEW_ORDER',
          title: isCounter
            ? `New Counter Order ${s.orderNumber}`
            : `New Shop Order ${s.orderNumber}`,
          body: `${member.fullName} placed a shop order worth ₹${(
            s.totalMinor / 100
          ).toFixed(2)} (${methodLabel}).`,
          payload: { entityType: 'ORDER', entityId: s.orderId },
          priority: 'HIGH',
        });
      }

      const upiIntentUrl = usesCompanyUpiAccount
        ? buildCompanyUpiIntent({
            upiVpa: companyUpi.upiVpa,
            beneficiaryName: companyUpi.beneficiaryName,
            amountMinor: totalPayableAcrossOrders,
            transactionNote: `Order ${createdOrders[0]!.orderNumber}`,
            orderRef: checkoutGroupId.slice(0, 12),
          })
        : null;

      invalidateMarketplaceCatalogCaches();
      marketplaceRealtimeHub.publish({
        type: 'product.stock_updated',
        gymId,
        memberId,
      });
      for (const s of sellerNotifications) {
        marketplaceRealtimeHub.publish({
          type: 'order.created',
          gymId: s.sellerGymId || gymId,
          orderId: s.orderId,
          memberId,
          status: 'PLACED',
        });
      }

      const paymentId = paymentRes.rows[0]!.id;
      let youpiSession: any = null;
      let youpiSessionError: string | null = null;
      if (input.paymentMethod === 'YOUPI_UPI') {
        try {
          const { youpiGatewayService } = await import('../payments/youpiGatewayService.js');
          const created = await youpiGatewayService.createSessionForTarget({
            gymId,
            targetType: 'MARKETPLACE_PAYMENT',
            targetId: paymentId,
            method: 'UPI',
          });
          youpiSession = created.session;
        } catch (err) {
          youpiSessionError =
            err instanceof Error ? err.message : 'Unable to initiate YouPI-PG checkout session.';
        }
      }

      return {
        checkoutGroupId,
        paymentId,
        paymentMethod: input.paymentMethod,
        totalMinor: totalPayableAcrossOrders,
        orders: createdOrders,
        youpiSession,
        youpiSessionError,
        companyReceivingAccount: usesCompanyUpiAccount
          ? {
              ...companyUpi,
              upiIntentUrl,
            }
          : null,
      };
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  /**
   * Member submits UTR / Bank Reference after paying into Company UPI / Bank.
   * Moves payment `AWAITING_UTR | REJECTED -> UNDER_REVIEW` and orders `PLACED -> PAYMENT_UNDER_REVIEW`,
   * extending inventory reservation lock to 24h while Admin verifies bank credit.
   */
  async submitPaymentUtr(
    gymId: string,
    memberId: string,
    paymentId: string,
    dto: { utrReference: string; proofImageUrl?: string; payerName?: string }
  ) {
    const utr = dto.utrReference.trim().toUpperCase();
    if (!UTR_RE.test(utr)) {
      throw AppError.validation('UTR / reference must be 6–40 alphanumeric characters.');
    }

    const pool = getDatabasePool();
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      const payRes = await client.query<{
        id: string;
        checkout_group_id: string;
        member_id: string;
        gym_id: string;
        payment_method: string;
        status: string;
        amount_minor: string;
      }>(
        `SELECT * FROM marketplace_payments
         WHERE id = $1 AND gym_id = $2 AND member_id = $3
         FOR UPDATE`,
        [paymentId, gymId, memberId]
      );
      const payment = payRes.rows[0];
      if (!payment) throw AppError.notFound('Payment record not found.');
      if (!['AWAITING_UTR', 'REJECTED'].includes(payment.status)) {
        throw AppError.conflict(`Payment in status '${payment.status}' cannot accept a new UTR.`);
      }
      if (payment.payment_method === 'PAY_AT_COUNTER') {
        throw AppError.validation('Pay at Counter orders are confirmed by the gym desk directly.');
      }

      const dup = await client.query(
        `SELECT id FROM marketplace_payments
         WHERE UPPER(utr_reference) = $1 AND status <> 'REJECTED' AND id <> $2
         LIMIT 1`,
        [utr, paymentId]
      );
      if (dup.rows.length > 0) {
        throw AppError.conflict('This UTR reference has already been submitted.');
      }

      await client.query(
        `UPDATE marketplace_payments
         SET utr_reference = $2,
             proof_image_url = COALESCE($3, proof_image_url),
             payer_name = COALESCE($4, payer_name),
             status = 'UNDER_REVIEW',
             rejection_reason = NULL,
             updated_at = NOW()
         WHERE id = $1`,
        [paymentId, utr, dto.proofImageUrl || null, dto.payerName || null]
      );

      await client.query(
        `UPDATE marketplace_orders
         SET status = 'PAYMENT_UNDER_REVIEW', updated_at = NOW()
         WHERE checkout_group_id = $1 AND status = 'PLACED'`,
        [payment.checkout_group_id]
      );

      // Extend inventory reservation hold to 24h while Central Admin verifies company bank statement
      await client.query(
        `UPDATE marketplace_inventory_reservations
         SET status = 'VERIFICATION_HOLD',
             expires_at = NOW() + INTERVAL '24 hours',
             updated_at = NOW()
         WHERE order_id IN (
           SELECT id FROM marketplace_orders WHERE checkout_group_id = $1
         ) AND status IN ('HELD', 'VERIFICATION_HOLD')`,
        [payment.checkout_group_id]
      );

      const affectedSellers = await client.query<{
        id: string;
        order_number: string;
        total_minor: string;
        owner_user_id: string | null;
        seller_gym_id: string | null;
      }>(
        `SELECT o.id, o.order_number, o.total_minor, s.owner_user_id, s.gym_id AS seller_gym_id
         FROM marketplace_orders o
         INNER JOIN marketplace_sellers s ON s.id = o.seller_id
         WHERE o.checkout_group_id = $1`,
        [payment.checkout_group_id]
      );

      await client.query('COMMIT');
      marketplaceRealtimeHub.publish({
        type: 'payment.utr_submitted',
        gymId: payment.gym_id,
        memberId: payment.member_id,
        status: 'UNDER_REVIEW',
      });
      for (const s of affectedSellers.rows) {
        await emitMarketplaceNotification({
          gymId: s.seller_gym_id || payment.gym_id,
          recipientType: 'OWNER',
          recipientId: s.owner_user_id,
          type: 'MARKETPLACE_PAYMENT_UTR_SUBMITTED',
          title: `Payment Submitted for ${s.order_number}`,
          body: `Member submitted payment proof (UTR ${utr}) of ₹${(Number(s.total_minor) / 100).toFixed(2)}. Central verification pending.`,
          payload: { entityType: 'ORDER', entityId: s.id, paymentId, utr },
          priority: 'HIGH',
        });
      }
      return {
        paymentId,
        status: 'UNDER_REVIEW',
        utrReference: utr,
        amountMinor: Number(payment.amount_minor),
      };
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  /**
   * Central Admin verifies payment in GymDeck's Company UPI/Bank statement.
   * - On APPROVE: Payment -> APPROVED, Orders -> PAID, Stock COMMITTED,
   *   Seller Ledger credited & Member XP/Coins granted, Seller + Buyer notified!
   * - On REJECT: Payment -> REJECTED with reason (member can retry UTR or cancel).
   */
  async adminVerifyCompanyUpiPayment(params: {
    paymentId: string;
    adminId: string;
    decision: 'APPROVE' | 'REJECT';
    reason?: string;
  }) {
    if (params.decision === 'REJECT' && !params.reason?.trim()) {
      throw AppError.validation('Rejection reason is required.');
    }

    const pool = getDatabasePool();
    const client = await pool.connect();

    const notifyTargets: Array<{
      gymId: string;
      ownerUserId: string | null;
      memberId: string;
      orderId: string;
      orderNumber: string;
      totalMinor: number;
    }> = [];

    try {
      await client.query('BEGIN');

      const payRes = await client.query<{
        id: string;
        checkout_group_id: string;
        member_id: string;
        gym_id: string;
        amount_minor: string;
        status: string;
        utr_reference: string | null;
      }>(`SELECT * FROM marketplace_payments WHERE id = $1 FOR UPDATE`, [params.paymentId]);
      const payment = payRes.rows[0];
      if (!payment) throw AppError.notFound('Payment record not found.');
      if (payment.status !== 'UNDER_REVIEW') {
        throw AppError.conflict(`Payment in status '${payment.status}' is not awaiting verification.`);
      }

      if (params.decision === 'REJECT') {
        await client.query(
          `UPDATE marketplace_payments
           SET status = 'REJECTED',
               rejection_reason = $2,
               verified_by_admin_id = $3,
               verified_at = NOW(),
               updated_at = NOW()
           WHERE id = $1`,
          [payment.id, params.reason!.trim(), params.adminId]
        );
        await client.query(
          `UPDATE marketplace_orders
           SET status = 'PLACED', updated_at = NOW()
           WHERE checkout_group_id = $1 AND status = 'PAYMENT_UNDER_REVIEW'`,
          [payment.checkout_group_id]
        );
        await client.query('COMMIT');

        await emitMarketplaceNotification({
          gymId: payment.gym_id,
          recipientType: 'MEMBER',
          recipientId: payment.member_id,
          type: 'MARKETPLACE_PAYMENT_REJECTED',
          title: 'Payment Verification Rejected',
          body: `UTR ${payment.utr_reference || ''} could not be verified: ${params.reason}. Please submit a valid UTR or cancel.`,
          payload: { entityType: 'PAYMENT', entityId: payment.id },
          priority: 'HIGH',
        });

        marketplaceRealtimeHub.publish({
          type: 'payment.verified',
          gymId: payment.gym_id,
          memberId: payment.member_id,
          status: 'REJECTED',
        });

        return { paymentId: payment.id, status: 'REJECTED' };
      }

      // APPROVE path
      await this.finalizePaymentApprovalTx(client, {
        paymentId: payment.id,
        checkoutGroupId: payment.checkout_group_id,
        gymId: payment.gym_id,
        memberId: payment.member_id,
        utrReference: payment.utr_reference,
        verifiedByAdminId: params.adminId,
        notifyTargets,
      });

      await client.query('COMMIT');
      await this.publishApprovalNotifications(payment.gym_id, payment.utr_reference, notifyTargets);

      return { paymentId: payment.id, status: 'APPROVED', verifiedOrders: notifyTargets.length };
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  /**
   * Authoritative settlement commit for YouPI-PG reconciled marketplace payments.
   * Idempotent: safely returns if payment is already APPROVED.
   */
  async commitReconciledGatewayPayment(paymentId: string, utrReference?: string | null) {
    const pool = getDatabasePool();
    const client = await pool.connect();
    const notifyTargets: Array<{
      gymId: string;
      ownerUserId: string | null;
      memberId: string;
      orderId: string;
      orderNumber: string;
      totalMinor: number;
    }> = [];

    try {
      await client.query('BEGIN');
      const payRes = await client.query<{
        id: string;
        checkout_group_id: string;
        member_id: string;
        gym_id: string;
        status: string;
        utr_reference: string | null;
      }>(`SELECT * FROM marketplace_payments WHERE id = $1 FOR UPDATE`, [paymentId]);
      const payment = payRes.rows[0];
      if (!payment) {
        await client.query('ROLLBACK');
        return null;
      }
      if (payment.status === 'APPROVED') {
        await client.query('COMMIT');
        return { paymentId: payment.id, status: 'APPROVED', alreadyCommitted: true };
      }

      const finalUtr = utrReference?.trim() || payment.utr_reference;
      await this.finalizePaymentApprovalTx(client, {
        paymentId: payment.id,
        checkoutGroupId: payment.checkout_group_id,
        gymId: payment.gym_id,
        memberId: payment.member_id,
        utrReference: finalUtr,
        verifiedByAdminId: null,
        notifyTargets,
      });

      await client.query('COMMIT');
      invalidateMarketplaceCatalogCaches();
      await this.publishApprovalNotifications(payment.gym_id, finalUtr, notifyTargets);
      return { paymentId: payment.id, status: 'APPROVED', verifiedOrders: notifyTargets.length };
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  private async finalizePaymentApprovalTx(
    client: PoolClient,
    params: {
      paymentId: string;
      checkoutGroupId: string;
      gymId: string;
      memberId: string;
      utrReference: string | null;
      verifiedByAdminId: string | null;
      notifyTargets: Array<{
        gymId: string;
        ownerUserId: string | null;
        memberId: string;
        orderId: string;
        orderNumber: string;
        totalMinor: number;
      }>;
    }
  ) {
    await client.query(
      `UPDATE marketplace_payments
       SET status = 'APPROVED',
           utr_reference = COALESCE($2, utr_reference),
           verified_by_admin_id = COALESCE($3, verified_by_admin_id),
           verified_at = NOW(),
           updated_at = NOW()
       WHERE id = $1`,
      [params.paymentId, params.utrReference, params.verifiedByAdminId]
    );

    const ordersRes = await client.query<{
      id: string;
      order_number: string;
      seller_id: string;
      total_minor: string;
      commission_minor: string;
      xp_earned: number;
      coins_earned: number;
      owner_user_id: string | null;
      seller_gym_id: string | null;
    }>(
      `SELECT o.id, o.order_number, o.seller_id, o.total_minor, o.commission_minor,
              o.xp_earned, o.coins_earned, s.owner_user_id, s.gym_id AS seller_gym_id
       FROM marketplace_orders o
       INNER JOIN marketplace_sellers s ON s.id = o.seller_id
       WHERE o.checkout_group_id = $1
         AND o.status IN ('PLACED', 'PAYMENT_UNDER_REVIEW')
       FOR UPDATE OF o`,
      [params.checkoutGroupId]
    );

    for (const ord of ordersRes.rows) {
      await client.query(
        `UPDATE marketplace_orders SET status = 'PAID', updated_at = NOW() WHERE id = $1`,
        [ord.id]
      );
      await this.commitOrderInventoryTx(client, ord.id, ord.seller_id, {
        orderNumber: ord.order_number,
        totalMinor: Number(ord.total_minor),
        commissionMinor: Number(ord.commission_minor),
        gymId: params.gymId,
        memberId: params.memberId,
        xpEarned: ord.xp_earned,
        coinsEarned: ord.coins_earned,
      });

      params.notifyTargets.push({
        gymId: ord.seller_gym_id || params.gymId,
        ownerUserId: ord.owner_user_id,
        memberId: params.memberId,
        orderId: ord.id,
        orderNumber: ord.order_number,
        totalMinor: Number(ord.total_minor),
      });
    }
  }

  private async publishApprovalNotifications(
    buyerGymId: string,
    utrReference: string | null,
    notifyTargets: Array<{
      gymId: string;
      ownerUserId: string | null;
      memberId: string;
      orderId: string;
      orderNumber: string;
      totalMinor: number;
    }>
  ) {
    for (const n of notifyTargets) {
      await emitMarketplaceNotification({
        gymId: n.gymId,
        recipientType: 'OWNER',
        recipientId: n.ownerUserId,
        type: 'MARKETPLACE_ORDER_PAID',
        title: `Payment Verified: Dispatch ${n.orderNumber}`,
        body: `GymDeck verified payment of ₹${(n.totalMinor / 100).toFixed(
          2
        )} for order ${n.orderNumber}. Please accept and pack.`,
        payload: { entityType: 'ORDER', entityId: n.orderId },
        priority: 'HIGH',
      });
      await emitMarketplaceNotification({
        gymId: buyerGymId,
        recipientType: 'MEMBER',
        recipientId: n.memberId,
        type: 'MARKETPLACE_PAYMENT_APPROVED',
        title: `Payment Confirmed for ${n.orderNumber}`,
        body: `Your online payment${utrReference ? ` (UTR ${utrReference})` : ''} is verified. The seller has been notified.`,
        payload: { entityType: 'ORDER', entityId: n.orderId },
        priority: 'HIGH',
      });
      marketplaceRealtimeHub.publish({
        type: 'payment.verified',
        gymId: n.gymId,
        memberId: n.memberId,
        orderId: n.orderId,
        status: 'APPROVED',
      });
    }
  }

  /**
   * P1 Counter Cash confirmation by Gym Owner / Staff for `PAY_AT_COUNTER` orders.
   */
  async ownerConfirmCounterPayment(sellerId: string, orderId: string) {
    const pool = getDatabasePool();
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      const res = await client.query<{
        id: string;
        order_number: string;
        checkout_group_id: string;
        gym_id: string;
        member_id: string;
        seller_id: string;
        payment_method: string;
        status: string;
        total_minor: string;
        commission_minor: string;
        xp_earned: number;
        coins_earned: number;
      }>(
        `SELECT * FROM marketplace_orders WHERE id = $1 AND seller_id = $2 FOR UPDATE`,
        [orderId, sellerId]
      );
      const ord = res.rows[0];
      if (!ord) throw AppError.notFound('Order not found for seller.');
      if (ord.payment_method !== 'PAY_AT_COUNTER') {
        throw AppError.validation('Only Pay at Counter orders can be confirmed at the desk.');
      }
      if (ord.status !== 'PLACED') {
        throw AppError.conflict(`Order in status '${ord.status}' is already processed.`);
      }

      await client.query(
        `UPDATE marketplace_payments
         SET status = 'PAID_AT_COUNTER', verified_at = NOW(), updated_at = NOW()
         WHERE checkout_group_id = $1`,
        [ord.checkout_group_id]
      );

      await client.query(
        `UPDATE marketplace_orders SET status = 'PAID', updated_at = NOW() WHERE id = $1`,
        [ord.id]
      );

      await this.commitOrderInventoryTx(client, ord.id, ord.seller_id, {
        orderNumber: ord.order_number,
        totalMinor: Number(ord.total_minor),
        commissionMinor: Number(ord.commission_minor),
        gymId: ord.gym_id,
        memberId: ord.member_id,
        xpEarned: ord.xp_earned,
        coinsEarned: ord.coins_earned,
      });

      await client.query('COMMIT');
      invalidateMarketplaceCatalogCaches();
      await emitMarketplaceNotification({
        gymId: ord.gym_id,
        recipientType: 'MEMBER',
        recipientId: ord.member_id,
        type: 'MARKETPLACE_ORDER_PAID',
        title: `Counter Payment Confirmed (${ord.order_number})`,
        body: `Your counter payment of ₹${(Number(ord.total_minor) / 100).toFixed(2)} has been received.`,
        payload: { entityType: 'ORDER', entityId: ord.id },
        priority: 'HIGH',
      });
      marketplaceRealtimeHub.publish({
        type: 'order.updated',
        gymId: ord.gym_id,
        sellerId: ord.seller_id,
        orderId: ord.id,
        memberId: ord.member_id,
        status: 'PAID',
      });
      return { orderId: ord.id, status: 'PAID' };
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  private async commitOrderInventoryTx(
    client: PoolClient,
    orderId: string,
    sellerId: string,
    meta: {
      orderNumber: string;
      totalMinor: number;
      commissionMinor: number;
      gymId: string;
      memberId: string;
      xpEarned: number;
      coinsEarned: number;
    }
  ) {
    const resRows = await client.query<{ id: string; variant_id: string; qty: number }>(
      `SELECT id, variant_id, qty
       FROM marketplace_inventory_reservations
       WHERE order_id = $1 AND status IN ('HELD', 'VERIFICATION_HOLD')
       FOR UPDATE`,
      [orderId]
    );

    for (const r of resRows.rows) {
      await client.query(
        `UPDATE marketplace_product_variants
         SET stock_qty = GREATEST(0, stock_qty - $2),
             reserved_qty = GREATEST(0, reserved_qty - $2),
             updated_at = NOW()
         WHERE id = $1`,
        [r.variant_id, r.qty]
      );
      await client.query(
        `UPDATE marketplace_inventory_reservations
         SET status = 'COMMITTED', updated_at = NOW()
         WHERE id = $1`,
        [r.id]
      );
    }

    await client.query(
      `INSERT INTO marketplace_ledger_entries (seller_id, order_id, entry_type, amount_minor, notes)
       VALUES ($1, $2, 'ORDER_CREDIT', $3, $4), ($1, $2, 'COMMISSION_DEBIT', $5, $6)`,
      [
        sellerId,
        orderId,
        meta.totalMinor,
        `Gross order payment ${meta.orderNumber}`,
        -meta.commissionMinor,
        `Platform commission (${meta.orderNumber})`,
      ]
    );

    if (meta.xpEarned > 0) {
      await client.query(
        `INSERT INTO marketplace_xp_ledger (gym_id, member_id, order_id, xp_delta, reason)
         VALUES ($1, $2, $3, $4, $5)`,
        [meta.gymId, meta.memberId, orderId, meta.xpEarned, `Order ${meta.orderNumber} purchase XP`]
      );
    }
    if (meta.coinsEarned > 0) {
      await client.query(
        `INSERT INTO marketplace_coin_ledger (gym_id, member_id, order_id, entry_type, coins_delta, reason)
         VALUES ($1, $2, $3, 'EARNED', $4, $5)`,
        [meta.gymId, meta.memberId, orderId, meta.coinsEarned, `Order ${meta.orderNumber} purchase reward`]
      );
    }
  }

  /**
   * Member cancels an order before READY_FOR_PICKUP / SHIPPED. Releases inventory & refunds coins.
   */
  async cancelOrderByMember(gymId: string, memberId: string, orderId: string, reason?: string) {
    const pool = getDatabasePool();
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      const res = await client.query<{
        id: string;
        order_number: string;
        checkout_group_id: string;
        seller_id: string;
        status: string;
        coins_redeemed: number;
        net_seller_payable_minor: string;
      }>(
        `SELECT id, order_number, checkout_group_id, seller_id, status, coins_redeemed, net_seller_payable_minor
         FROM marketplace_orders
         WHERE id = $1 AND gym_id = $2 AND member_id = $3
         FOR UPDATE`,
        [orderId, gymId, memberId]
      );
      const ord = res.rows[0];
      if (!ord) throw AppError.notFound('Order not found.');
      if (ord.status === 'CANCELLED') {
        await client.query('COMMIT');
        return { orderId: ord.id, status: 'CANCELLED', idempotent: true };
      }
      if (!['PLACED', 'PAYMENT_UNDER_REVIEW', 'PAID', 'SELLER_ACCEPTED'].includes(ord.status)) {
        throw AppError.conflict(`Order cannot be cancelled once '${ord.status}'.`);
      }

      const wasPaid = ['PAID', 'SELLER_ACCEPTED'].includes(ord.status);

      const holds = await client.query<{
        id: string;
        variant_id: string;
        qty: number;
        status: string;
      }>(
        `SELECT id, variant_id, qty, status
         FROM marketplace_inventory_reservations
         WHERE order_id = $1 AND status IN ('HELD', 'VERIFICATION_HOLD', 'COMMITTED')
         FOR UPDATE`,
        [ord.id]
      );

      for (const h of holds.rows) {
        if (h.status === 'COMMITTED') {
          await client.query(
            `UPDATE marketplace_product_variants SET stock_qty = stock_qty + $2, updated_at = NOW() WHERE id = $1`,
            [h.variant_id, h.qty]
          );
        } else {
          await client.query(
            `UPDATE marketplace_product_variants SET reserved_qty = GREATEST(0, reserved_qty - $2), updated_at = NOW() WHERE id = $1`,
            [h.variant_id, h.qty]
          );
        }
        await client.query(
          `UPDATE marketplace_inventory_reservations SET status = 'RELEASED', updated_at = NOW() WHERE id = $1`,
          [h.id]
        );
      }

      // AUD-02: Idempotent ledger reversal & REFUND_PENDING for paid-order cancellations
      if (wasPaid) {
        const existingClawback = await client.query(
          `SELECT id FROM marketplace_ledger_entries
           WHERE order_id = $1 AND entry_type = 'REFUND_CLAWBACK'
           LIMIT 1`,
          [ord.id]
        );
        if (existingClawback.rows.length === 0) {
          await client.query(
            `INSERT INTO marketplace_ledger_entries (seller_id, order_id, entry_type, amount_minor, notes)
             VALUES ($1, $2, 'REFUND_CLAWBACK', $3, $4)`,
            [
              ord.seller_id,
              ord.id,
              -Number(ord.net_seller_payable_minor),
              `Paid order ${ord.order_number} cancelled by member`,
            ]
          );
        }

        await client.query(
          `UPDATE marketplace_payments
           SET status = 'REFUND_PENDING', updated_at = NOW()
           WHERE checkout_group_id = $1 AND status IN ('APPROVED', 'PAID_AT_COUNTER')`,
          [ord.checkout_group_id]
        );
      }

      if (ord.coins_redeemed > 0) {
        const existingCoinRev = await client.query(
          `SELECT id FROM marketplace_coin_ledger
           WHERE order_id = $1 AND entry_type = 'REVERSED'
           LIMIT 1`,
          [ord.id]
        );
        if (existingCoinRev.rows.length === 0) {
          await client.query(
            `INSERT INTO marketplace_coin_ledger (gym_id, member_id, order_id, entry_type, coins_delta, reason)
             VALUES ($1, $2, $3, 'REVERSED', $4, $5)`,
            [gymId, memberId, ord.id, ord.coins_redeemed, `Cancelled order ${ord.order_number}`]
          );
        }
      }

      // AUD-05: Restore LIVE status if stock was replenished on cancellation
      const orderProducts = await client.query<{ product_id: string }>(
        `SELECT DISTINCT product_id FROM marketplace_order_items WHERE order_id = $1`,
        [ord.id]
      );
      for (const row of orderProducts.rows) {
        await this.syncProductAvailabilityTx(client, row.product_id);
      }

      await client.query(
        `UPDATE marketplace_orders
         SET status = 'CANCELLED', cancelled_reason = $2, updated_at = NOW()
         WHERE id = $1`,
        [ord.id, reason?.trim() || 'Cancelled by member']
      );

      await client.query('COMMIT');
      invalidateMarketplaceCatalogCaches();
      marketplaceRealtimeHub.publish({
        type: 'product.stock_updated',
        gymId,
        memberId,
      });
      marketplaceRealtimeHub.publish({
        type: 'order.updated',
        gymId,
        sellerId: ord.seller_id,
        orderId: ord.id,
        memberId,
        status: 'CANCELLED',
      });
      return { orderId: ord.id, status: 'CANCELLED' };
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  /**
   * AUD-05: Synchronize product status between LIVE and OUT_OF_STOCK based on total variant availability.
   * Preserves DRAFT, PENDING_REVIEW, REJECTED, and TAKEN_DOWN states.
   */
  private async syncProductAvailabilityTx(client: PoolClient, productId: string): Promise<void> {
    const prodRes = await client.query<{ status: string }>(
      `SELECT status FROM marketplace_products WHERE id = $1 FOR UPDATE`,
      [productId]
    );
    const prod = prodRes.rows[0];
    if (!prod || !['LIVE', 'OUT_OF_STOCK'].includes(prod.status)) return;

    const availRes = await client.query<{ avail: string }>(
      `SELECT COALESCE(SUM(GREATEST(0, stock_qty - reserved_qty)), 0)::text AS avail
       FROM marketplace_product_variants
       WHERE product_id = $1 AND is_active = TRUE`,
      [productId]
    );
    const avail = Number(availRes.rows[0]?.avail || 0);
    const nextStatus = avail > 0 ? 'LIVE' : 'OUT_OF_STOCK';
    if (nextStatus !== prod.status) {
      await client.query(
        `UPDATE marketplace_products SET status = $2, updated_at = NOW() WHERE id = $1`,
        [productId, nextStatus]
      );
    }
  }

  async listMemberOrders(gymId: string, memberId: string) {
    const orders = await db
      .select({
        order: marketplaceOrders,
        sellerName: marketplaceSellers.displayName,
      })
      .from(marketplaceOrders)
      .innerJoin(marketplaceSellers, eq(marketplaceOrders.sellerId, marketplaceSellers.id))
      .where(and(eq(marketplaceOrders.gymId, gymId), eq(marketplaceOrders.memberId, memberId)))
      .orderBy(desc(marketplaceOrders.createdAt));

    if (!orders.length) return [];
    const orderIds = orders.map((o) => o.order.id);
    const items = await db
      .select()
      .from(marketplaceOrderItems)
      .where(inArray(marketplaceOrderItems.orderId, orderIds));
    const shipments = await db
      .select()
      .from(marketplaceShipments)
      .where(inArray(marketplaceShipments.orderId, orderIds));
    const payments = await db
      .select()
      .from(marketplacePayments)
      .where(
        inArray(
          marketplacePayments.checkoutGroupId,
          orders.map((o) => o.order.checkoutGroupId)
        )
      );

    const itemsByOrder = new Map<string, typeof items>();
    for (const it of items) {
      const list = itemsByOrder.get(it.orderId) || [];
      list.push(it);
      itemsByOrder.set(it.orderId, list);
    }
    const shipByOrder = new Map(shipments.map((s) => [s.orderId, s]));
    const payByGroup = new Map(payments.map((p) => [p.checkoutGroupId, p]));

    return orders.map(({ order, sellerName }) => {
      const ship = shipByOrder.get(order.id);
      const pay = payByGroup.get(order.checkoutGroupId);
      const pickupOtpPlaintext =
        order.status === 'READY_FOR_PICKUP' && ship?.metaJson?.pickupOtpEnc
          ? decryptField(String(ship.metaJson.pickupOtpEnc))
          : null;

      return {
        id: order.id,
        orderNumber: order.orderNumber,
        checkoutGroupId: order.checkoutGroupId,
        sellerId: order.sellerId,
        sellerName,
        fulfilmentMode: order.fulfilmentMode,
        paymentMethod: order.paymentMethod,
        status: order.status,
        subtotalMinor: order.subtotalMinor,
        discountMinor: order.discountMinor,
        shippingMinor: order.shippingMinor,
        gstTotalMinor: order.gstTotalMinor,
        totalMinor: order.totalMinor,
        xpEarned: order.xpEarned,
        coinsEarned: order.coinsEarned,
        coinsRedeemed: order.coinsRedeemed,
        pickupOtp: pickupOtpPlaintext,
        pickupOtpExpiresAt: order.pickupOtpExpiresAt,
        deliveredAt: order.deliveredAt,
        returnWindowEndsAt: order.returnWindowEndsAt,
        items: itemsByOrder.get(order.id) || [],
        shipment: ship
          ? {
              provider: ship.provider,
              awbNumber: ship.awbNumber,
              trackingUrl: ship.trackingUrl,
              courierName: ship.courierName,
              status: ship.status,
              proofOfDeliveryUrl: ship.proofOfDeliveryUrl,
            }
          : null,
        payment: pay
          ? {
              id: pay.id,
              status: pay.status,
              utrReference: pay.utrReference,
              companyUpiVpa: pay.companyUpiVpaSnapshot,
              rejectionReason: pay.rejectionReason,
            }
          : null,
        createdAt: order.createdAt,
      };
    });
  }

  async listSellerOrders(sellerId: string, statusFilter?: string) {
    const orders = await db
      .select()
      .from(marketplaceOrders)
      .where(eq(marketplaceOrders.sellerId, sellerId))
      .orderBy(desc(marketplaceOrders.createdAt));

    const filtered = statusFilter ? orders.filter((o) => o.status === statusFilter) : orders;
    if (!filtered.length) return [];

    const orderIds = filtered.map((o) => o.id);
    const items = await db
      .select()
      .from(marketplaceOrderItems)
      .where(inArray(marketplaceOrderItems.orderId, orderIds));
    const shipments = await db
      .select()
      .from(marketplaceShipments)
      .where(inArray(marketplaceShipments.orderId, orderIds));

    const itemsByOrder = new Map<string, typeof items>();
    for (const it of items) {
      const list = itemsByOrder.get(it.orderId) || [];
      list.push(it);
      itemsByOrder.set(it.orderId, list);
    }
    const shipByOrder = new Map(shipments.map((s) => [s.orderId, s]));

    return filtered.map((order) => {
      const piiRedacted = Boolean(order.buyerPiiRedactedAt) || order.status === 'SETTLED';
      return {
        id: order.id,
        orderNumber: order.orderNumber,
        fulfilmentMode: order.fulfilmentMode,
        paymentMethod: order.paymentMethod,
        status: order.status,
        totalMinor: order.totalMinor,
        commissionBps: order.commissionBps,
        commissionMinor: order.commissionMinor,
        netSellerPayableMinor: order.netSellerPayableMinor,
        // Seller sees buyer fulfilment PII only while order is active (privacy constraint)
        buyerName: piiRedacted ? 'Redacted Buyer' : order.buyerName,
        buyerPhone: piiRedacted ? null : order.buyerPhone,
        shippingAddressJson: piiRedacted ? {} : order.shippingAddressJson,
        deliveredAt: order.deliveredAt,
        returnWindowEndsAt: order.returnWindowEndsAt,
        items: itemsByOrder.get(order.id) || [],
        shipment: shipByOrder.get(order.id) || null,
        createdAt: order.createdAt,
      };
    });
  }
}

export const marketplaceOrderService = new MarketplaceOrderService();
