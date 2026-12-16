/**
 * GymDeck Marketplace — Fulfilment (Gym Pickup OTP, Self-Delivery, Courier Adapter),
 * 7-Day Returns, Disputes, Verified Reviews & Settlement Payouts
 */

import { PoolClient } from 'pg';
import { and, desc, eq, sql } from 'drizzle-orm';
import { db, getDatabasePool } from '../../shared/database';
import {
  marketplaceDisputes,
  marketplaceLedgerEntries,
  marketplaceOrderItems,
  marketplaceOrders,
  marketplacePayouts,
  marketplaceProducts,
  marketplaceReturns,
  marketplaceReviews,
  marketplaceSellers,
  marketplaceShipments,
} from '../../shared/database/schema';
import { AppError } from '../../shared/errors';
import { constantTimeCompare, generateSecureOtp, hashToken } from '../../shared/security/crypto';
import { encryptField } from '../../shared/security/fieldEncryption';
import { CourierProviderKey, getCourierProvider } from './courierProvider';
import { getActiveCommissionPolicy } from './governanceClient';
import { emitMarketplaceNotification } from './notificationHelper';
import { marketplaceRealtimeHub } from './cacheAndEvents';

const MAX_OTP_ATTEMPTS = 5;

export class MarketplaceFulfilmentService {
  private async getSellerOrderOrThrow(sellerId: string, orderId: string) {
    const [order] = await db
      .select()
      .from(marketplaceOrders)
      .where(and(eq(marketplaceOrders.id, orderId), eq(marketplaceOrders.sellerId, sellerId)))
      .limit(1);
    if (!order) throw AppError.notFound('Order not found for seller.');
    return order;
  }

  async acceptOrder(sellerId: string, orderId: string) {
    const order = await this.getSellerOrderOrThrow(sellerId, orderId);
    const isCodPlaced = order.paymentMethod === 'COD' && order.status === 'PLACED';
    if (order.status !== 'PAID' && !isCodPlaced) {
      throw AppError.conflict(`Order must be PAID before accepting (current: ${order.status}).`);
    }

    const [updated] = await db
      .update(marketplaceOrders)
      .set({ status: 'SELLER_ACCEPTED', updatedAt: new Date() })
      .where(eq(marketplaceOrders.id, order.id))
      .returning();

    await emitMarketplaceNotification({
      gymId: order.gymId,
      recipientType: 'MEMBER',
      recipientId: order.memberId,
      type: 'MARKETPLACE_ORDER_ACCEPTED',
      title: `Order ${order.orderNumber} Accepted`,
      body: 'The seller has accepted your order and is preparing your items.',
      payload: { entityType: 'ORDER', entityId: order.id },
    });

    marketplaceRealtimeHub.publish({
      type: 'order.updated',
      gymId: order.gymId,
      sellerId: order.sellerId,
      orderId: order.id,
      memberId: order.memberId,
      status: 'SELLER_ACCEPTED',
    });

    return updated!;
  }

  async packOrder(sellerId: string, orderId: string) {
    const order = await this.getSellerOrderOrThrow(sellerId, orderId);
    if (!['PAID', 'SELLER_ACCEPTED'].includes(order.status) && !(order.paymentMethod === 'COD' && order.status === 'PLACED')) {
      throw AppError.conflict(`Order in status '${order.status}' cannot be marked packed.`);
    }

    const [updated] = await db
      .update(marketplaceOrders)
      .set({ status: 'PACKED', updatedAt: new Date() })
      .where(eq(marketplaceOrders.id, order.id))
      .returning();

    marketplaceRealtimeHub.publish({
      type: 'order.updated',
      gymId: order.gymId,
      sellerId: order.sellerId,
      orderId: order.id,
      memberId: order.memberId,
      status: 'PACKED',
    });

    return updated!;
  }

  /**
   * For GYM_PICKUP orders: generates 6-digit OTP, stores SHA-256 hash + encrypted member-view token,
   * transitions order to READY_FOR_PICKUP and notifies member.
   */
  async markReadyForPickup(sellerId: string, orderId: string) {
    const order = await this.getSellerOrderOrThrow(sellerId, orderId);
    if (order.fulfilmentMode !== 'GYM_PICKUP') {
      throw AppError.validation('Ready-for-pickup OTP is only applicable to GYM_PICKUP orders.');
    }
    if (!['SELLER_ACCEPTED', 'PACKED', 'PAID'].includes(order.status)) {
      throw AppError.conflict(`Order in status '${order.status}' cannot transition to READY_FOR_PICKUP.`);
    }

    const otp = generateSecureOtp();
    const otpHash = hashToken(otp);
    const otpEnc = encryptField(otp);
    const expiresAt = new Date(Date.now() + 72 * 60 * 60 * 1000); // 72h pickup window

    await db.transaction(async (tx) => {
      await tx
        .update(marketplaceOrders)
        .set({
          status: 'READY_FOR_PICKUP',
          pickupOtpHash: otpHash,
          pickupOtpLast4Hint: otp.slice(-4),
          pickupOtpAttempts: 0,
          pickupOtpExpiresAt: expiresAt,
          pickupOtpLockedUntil: null,
          updatedAt: new Date(),
        })
        .where(eq(marketplaceOrders.id, order.id));

      await tx
        .update(marketplaceShipments)
        .set({
          status: 'READY_FOR_PICKUP',
          metaJson: sql`COALESCE(${marketplaceShipments.metaJson}, '{}'::jsonb) || ${JSON.stringify({ pickupOtpEnc: otpEnc })}::jsonb`,
          updatedAt: new Date(),
        })
        .where(eq(marketplaceShipments.orderId, order.id));
    });

    await emitMarketplaceNotification({
      gymId: order.gymId,
      recipientType: 'MEMBER',
      recipientId: order.memberId,
      type: 'MARKETPLACE_PICKUP_READY',
      title: `Pickup Ready: ${order.orderNumber}`,
      body: `Your order is ready at the gym counter. Show your 6-digit Pickup OTP (****${otp.slice(-2)}) to collect.`,
      payload: { entityType: 'ORDER', entityId: order.id },
      priority: 'HIGH',
    });

    marketplaceRealtimeHub.publish({
      type: 'order.updated',
      gymId: order.gymId,
      sellerId: order.sellerId,
      orderId: order.id,
      memberId: order.memberId,
      status: 'READY_FOR_PICKUP',
    });

    return { orderId: order.id, status: 'READY_FOR_PICKUP', expiresAt };
  }

  /**
   * Counter OTP verification for GYM_PICKUP handover.
   * Enforces max 5 failed guesses -> 15 min lockout, starts 7-day RETURN_WINDOW,
   * and creates HELD payout row for Company UPI/Bank orders.
   */
  async verifyPickupOtpAndDeliver(sellerId: string, orderId: string, otpInput: string) {
    const cleanOtp = (otpInput || '').trim();
    if (!/^\d{6}$/.test(cleanOtp)) {
      throw AppError.validation('Pickup OTP must be 6 digits.');
    }

    const pool = getDatabasePool();
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const ordRes = await client.query<{
        id: string;
        order_number: string;
        gym_id: string;
        member_id: string;
        seller_id: string;
        status: string;
        payment_method: string;
        total_minor: string;
        commission_minor: string;
        net_seller_payable_minor: string;
        pickup_otp_hash: string | null;
        pickup_otp_attempts: number;
        pickup_otp_expires_at: Date | null;
        pickup_otp_locked_until: Date | null;
      }>(
        `SELECT * FROM marketplace_orders WHERE id = $1 AND seller_id = $2 FOR UPDATE`,
        [orderId, sellerId]
      );
      const ord = ordRes.rows[0];
      if (!ord) throw AppError.notFound('Order not found for seller.');
      if (ord.status !== 'READY_FOR_PICKUP') {
        throw AppError.conflict(`Order must be READY_FOR_PICKUP (current: ${ord.status}).`);
      }
      if (ord.pickup_otp_locked_until && new Date(ord.pickup_otp_locked_until) > new Date()) {
        throw AppError.rateLimited('Pickup OTP locked for 15 minutes due to multiple incorrect attempts.');
      }
      if (!ord.pickup_otp_hash || (ord.pickup_otp_expires_at && new Date(ord.pickup_otp_expires_at) < new Date())) {
        throw AppError.conflict('Pickup OTP expired. Regenerate Ready-for-Pickup OTP.');
      }

      const candidateHash = hashToken(cleanOtp);
      if (!constantTimeCompare(candidateHash, ord.pickup_otp_hash)) {
        const nextAttempts = ord.pickup_otp_attempts + 1;
        const lockUntil = nextAttempts >= MAX_OTP_ATTEMPTS ? new Date(Date.now() + 15 * 60 * 1000) : null;
        await client.query(
          `UPDATE marketplace_orders
           SET pickup_otp_attempts = $2, pickup_otp_locked_until = $3, updated_at = NOW()
           WHERE id = $1`,
          [ord.id, nextAttempts, lockUntil]
        );
        await client.query('COMMIT');
        throw AppError.unauthorized(
          lockUntil
            ? 'Maximum OTP attempts exceeded. Locked for 15 minutes.'
            : `Incorrect Pickup OTP (${MAX_OTP_ATTEMPTS - nextAttempts} attempts left).`
        );
      }

      const policy = await getActiveCommissionPolicy();
      const holdEndsAt = new Date(Date.now() + policy.holdDays * 24 * 60 * 60 * 1000);

      await this.transitionDeliveredAndCreatePayoutTx(client, {
        orderId: ord.id,
        sellerId: ord.seller_id,
        paymentMethod: ord.payment_method,
        totalMinor: Number(ord.total_minor),
        commissionMinor: Number(ord.commission_minor),
        netSellerPayableMinor: Number(ord.net_seller_payable_minor),
        holdUntil: holdEndsAt,
        proofUrl: null,
      });

      await client.query('COMMIT');

      await emitMarketplaceNotification({
        gymId: ord.gym_id,
        recipientType: 'MEMBER',
        recipientId: ord.member_id,
        type: 'MARKETPLACE_ORDER_DELIVERED',
        title: `Order ${ord.order_number} Picked Up`,
        body: `Your order has been handed over. 7-day return window is open until ${holdEndsAt.toDateString()}.`,
        payload: { entityType: 'ORDER', entityId: ord.id },
      });

      marketplaceRealtimeHub.publish({
        type: 'order.updated',
        gymId: ord.gym_id,
        sellerId: ord.seller_id,
        orderId: ord.id,
        memberId: ord.member_id,
        status: 'RETURN_WINDOW',
      });

      return {
        orderId: ord.id,
        status: 'RETURN_WINDOW',
        returnWindowEndsAt: holdEndsAt,
      };
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  /**
   * Dispatch via Seller Self-Delivery (`SELLER_SELF_DELIVERY`) OR Platform Courier (`SHIPROCKET` / `DELHIVERY`).
   */
  async dispatchOrder(
    sellerId: string,
    orderId: string,
    dto: {
      provider?: CourierProviderKey;
      courierName?: string;
      awbNumber?: string;
      trackingUrl?: string;
    }
  ) {
    const order = await this.getSellerOrderOrThrow(sellerId, orderId);
    if (order.fulfilmentMode === 'GYM_PICKUP') {
      throw AppError.validation('Use Ready-for-Pickup OTP handover for Gym Pickup orders.');
    }
    if (!['PACKED', 'SELLER_ACCEPTED', 'PAID'].includes(order.status)) {
      throw AppError.conflict(`Order in status '${order.status}' cannot be dispatched.`);
    }

    const [seller] = await db
      .select()
      .from(marketplaceSellers)
      .where(eq(marketplaceSellers.id, sellerId))
      .limit(1);

    let providerKey: CourierProviderKey = dto.provider || 'SELLER_OWN';
    if (order.fulfilmentMode === 'PLATFORM_COURIER' && providerKey === 'SELLER_OWN') {
      providerKey = 'SHIPROCKET';
    }

    let awbNumber = dto.awbNumber?.trim() || '';
    let trackingUrl = dto.trackingUrl?.trim() || '';
    let courierName = dto.courierName?.trim() || 'Seller Self Delivery';

    if (providerKey !== 'SELLER_OWN' || !awbNumber) {
      const adapter = getCourierProvider(providerKey);
      const created = await adapter.createShipment({
        orderNumber: order.orderNumber,
        pickupName: seller?.displayName || 'GymDeck Seller',
        pickupPincode: seller?.pincode || '400001',
        pickupPhone: '9999999999',
        buyerName: order.buyerName,
        buyerPhone: order.buyerPhone,
        shippingAddress: order.shippingAddressJson || {},
        weightGrams: 500,
        declaredValueMinor: order.totalMinor,
      });
      awbNumber = created.awbNumber;
      trackingUrl = trackingUrl || created.trackingUrl;
      courierName = dto.courierName?.trim() || created.courierName;
    }

    await db.transaction(async (tx) => {
      await tx
        .update(marketplaceOrders)
        .set({ status: 'SHIPPED', updatedAt: new Date() })
        .where(eq(marketplaceOrders.id, order.id));

      await tx
        .update(marketplaceShipments)
        .set({
          provider: providerKey,
          awbNumber,
          trackingUrl,
          courierName,
          status: 'IN_TRANSIT',
          updatedAt: new Date(),
        })
        .where(eq(marketplaceShipments.orderId, order.id));
    });

    await emitMarketplaceNotification({
      gymId: order.gymId,
      recipientType: 'MEMBER',
      recipientId: order.memberId,
      type: 'MARKETPLACE_ORDER_SHIPPED',
      title: `Order ${order.orderNumber} Dispatched`,
      body: `Shipped via ${courierName} (Tracking/AWB: ${awbNumber}).`,
      payload: { entityType: 'ORDER', entityId: order.id, awbNumber, trackingUrl },
      priority: 'HIGH',
    });

    marketplaceRealtimeHub.publish({
      type: 'order.updated',
      gymId: order.gymId,
      sellerId: order.sellerId,
      orderId: order.id,
      memberId: order.memberId,
      status: 'SHIPPED',
    });

    return { orderId: order.id, status: 'SHIPPED', awbNumber, courierName, trackingUrl };
  }

  /**
   * Seller Self-Delivery proof-of-delivery completion. Starts 7-day RETURN_WINDOW & creates HELD payout.
   */
  async markSelfDeliveryDelivered(sellerId: string, orderId: string, proofOfDeliveryUrl?: string) {
    const order = await this.getSellerOrderOrThrow(sellerId, orderId);
    if (order.fulfilmentMode !== 'SELLER_SELF_DELIVERY') {
      throw AppError.validation('Only Seller Self-Delivery orders can be marked delivered manually by seller.');
    }
    if (order.status !== 'SHIPPED') {
      throw AppError.conflict(`Order must be SHIPPED before delivery confirmation.`);
    }

    const policy = await getActiveCommissionPolicy();
    const holdEndsAt = new Date(Date.now() + policy.holdDays * 24 * 60 * 60 * 1000);

    const pool = getDatabasePool();
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await this.transitionDeliveredAndCreatePayoutTx(client, {
        orderId: order.id,
        sellerId: order.sellerId,
        paymentMethod: order.paymentMethod,
        totalMinor: order.totalMinor,
        commissionMinor: order.commissionMinor,
        netSellerPayableMinor: order.netSellerPayableMinor,
        holdUntil: holdEndsAt,
        proofUrl: proofOfDeliveryUrl || null,
      });
      await client.query('COMMIT');
      marketplaceRealtimeHub.publish({
        type: 'order.updated',
        gymId: order.gymId,
        sellerId: order.sellerId,
        orderId: order.id,
        memberId: order.memberId,
        status: 'RETURN_WINDOW',
      });
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }

    return { orderId: order.id, status: 'RETURN_WINDOW', returnWindowEndsAt: holdEndsAt };
  }

  /**
   * Courier webhook ingestion for Shiprocket / Delhivery.
   */
  async handleCourierWebhook(
    provider: CourierProviderKey,
    rawBody: Buffer | string,
    signatureHeader: string | undefined,
    payload: Record<string, unknown>
  ) {
    const adapter = getCourierProvider(provider);
    if (!adapter.verifyWebhook(rawBody, signatureHeader)) {
      throw AppError.unauthorized(`Invalid ${provider} webhook signature.`);
    }
    const normalized = adapter.normalizeWebhook(payload);

    const [shipment] = await db
      .select()
      .from(marketplaceShipments)
      .where(eq(marketplaceShipments.awbNumber, normalized.awbNumber))
      .limit(1);

    if (!shipment) {
      return { ignored: true, reason: 'AWB not found' };
    }

    const [order] = await db
      .select()
      .from(marketplaceOrders)
      .where(eq(marketplaceOrders.id, shipment.orderId))
      .limit(1);
    if (!order) return { ignored: true };

    if (normalized.mappedOrderStatus === 'DELIVERED' && order.status === 'SHIPPED') {
      const policy = await getActiveCommissionPolicy();
      const holdEndsAt = new Date(Date.now() + policy.holdDays * 24 * 60 * 60 * 1000);
      const pool = getDatabasePool();
      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        await this.transitionDeliveredAndCreatePayoutTx(client, {
          orderId: order.id,
          sellerId: order.sellerId,
          paymentMethod: order.paymentMethod,
          totalMinor: order.totalMinor,
          commissionMinor: order.commissionMinor,
          netSellerPayableMinor: order.netSellerPayableMinor,
          holdUntil: holdEndsAt,
          proofUrl: null,
        });
        await client.query('COMMIT');
      } catch (err) {
        await client.query('ROLLBACK');
        throw err;
      } finally {
        client.release();
      }
      return { processed: true, orderId: order.id, status: 'RETURN_WINDOW' };
    }

    await db
      .update(marketplaceShipments)
      .set({
        status: normalized.shipmentStatus,
        trackingUrl: normalized.trackingUrl || shipment.trackingUrl,
        lastWebhookAt: normalized.occurredAt,
        updatedAt: new Date(),
      })
      .where(eq(marketplaceShipments.id, shipment.id));

    return { processed: true, orderId: order.id, shipmentStatus: normalized.shipmentStatus };
  }

  private async transitionDeliveredAndCreatePayoutTx(
    client: PoolClient,
    params: {
      orderId: string;
      sellerId: string;
      paymentMethod: string;
      totalMinor: number;
      commissionMinor: number;
      netSellerPayableMinor: number;
      holdUntil: Date;
      proofUrl: string | null;
    }
  ) {
    await client.query(
      `UPDATE marketplace_orders
       SET status = 'RETURN_WINDOW',
           delivered_at = NOW(),
           return_window_ends_at = $2,
           updated_at = NOW()
       WHERE id = $1`,
      [params.orderId, params.holdUntil]
    );

    await client.query(
      `UPDATE marketplace_shipments
       SET status = 'DELIVERED',
           proof_of_delivery_url = COALESCE($2, proof_of_delivery_url),
           meta_json = '{}'::jsonb,
           updated_at = NOW()
       WHERE order_id = $1`,
      [params.orderId, params.proofUrl]
    );

    // Company UPI / Bank collections owe seller a payout after the 7-day return hold
    if (params.paymentMethod !== 'PAY_AT_COUNTER') {
      const sellerRes = await client.query<{
        payout_upi_vpa_masked: string | null;
        payout_bank_account_last4: string | null;
      }>(
        `SELECT payout_upi_vpa_masked, payout_bank_account_last4
         FROM marketplace_sellers WHERE id = $1 LIMIT 1`,
        [params.sellerId]
      );
      const seller = sellerRes.rows[0];
      const destMasked = seller?.payout_upi_vpa_masked
        ? `UPI: ${seller.payout_upi_vpa_masked}`
        : seller?.payout_bank_account_last4
          ? `Bank A/C ****${seller.payout_bank_account_last4}`
          : null;

      await client.query(
        `INSERT INTO marketplace_payouts (
           seller_id, order_id, gross_minor, commission_minor, tds_tcs_minor,
           net_payable_minor, status, hold_until, destination_masked
         ) VALUES ($1, $2, $3, $4, 0, $5, 'HOLD_RETURN_WINDOW', $6, $7)`,
        [
          params.sellerId,
          params.orderId,
          params.totalMinor,
          params.commissionMinor,
          params.netSellerPayableMinor,
          params.holdUntil,
          destMasked,
        ]
      );
    }
  }

  /**
   * Member requests a return within the 7-day return window.
   */
  async requestReturn(
    gymId: string,
    memberId: string,
    orderId: string,
    dto: { reasonCode: string; description?: string; evidenceUrls?: string[] }
  ) {
    const [order] = await db
      .select()
      .from(marketplaceOrders)
      .where(
        and(
          eq(marketplaceOrders.id, orderId),
          eq(marketplaceOrders.gymId, gymId),
          eq(marketplaceOrders.memberId, memberId)
        )
      )
      .limit(1);

    if (!order) throw AppError.notFound('Order not found.');
    if (!['DELIVERED', 'RETURN_WINDOW'].includes(order.status)) {
      throw AppError.conflict(`Return not eligible for order status '${order.status}'.`);
    }
    if (order.returnWindowEndsAt && new Date(order.returnWindowEndsAt) < new Date()) {
      throw AppError.conflict('The 7-day return window for this order has expired.');
    }

    const created = await db.transaction(async (tx) => {
      const [ret] = await tx
        .insert(marketplaceReturns)
        .values({
          orderId: order.id,
          memberId,
          reasonCode: dto.reasonCode.trim().toUpperCase(),
          description: dto.description?.trim() || null,
          evidenceUrlsJson: dto.evidenceUrls || [],
          status: 'REQUESTED',
          refundAmountMinor: order.totalMinor,
        })
        .returning();

      await tx
        .update(marketplaceOrders)
        .set({ status: 'RETURN_REQUESTED', updatedAt: new Date() })
        .where(eq(marketplaceOrders.id, order.id));

      return ret!;
    });

    return created;
  }

  /**
   * Admin reviews a return request (APPROVE / REJECT / MARK_REFUNDED).
   */
  async adminReviewReturn(params: {
    returnId: string;
    adminId: string;
    action: 'APPROVE' | 'REJECT' | 'MARK_REFUNDED';
    notes?: string;
    refundUtr?: string;
  }) {
    const [ret] = await db
      .select()
      .from(marketplaceReturns)
      .where(eq(marketplaceReturns.id, params.returnId))
      .limit(1);
    if (!ret) throw AppError.notFound('Return request not found.');

    const [order] = await db
      .select()
      .from(marketplaceOrders)
      .where(eq(marketplaceOrders.id, ret.orderId))
      .limit(1);
    if (!order) throw AppError.notFound('Linked order not found.');

    if (params.action === 'REJECT') {
      await db.transaction(async (tx) => {
        await tx
          .update(marketplaceReturns)
          .set({
            status: 'REJECTED',
            resolutionNotes: params.notes?.trim() || null,
            resolvedByAdminId: params.adminId,
            updatedAt: new Date(),
          })
          .where(eq(marketplaceReturns.id, ret.id));

        await tx
          .update(marketplaceOrders)
          .set({ status: 'RETURN_WINDOW', updatedAt: new Date() })
          .where(eq(marketplaceOrders.id, order.id));
      });
      return { returnId: ret.id, status: 'REJECTED' };
    }

    if (params.action === 'APPROVE') {
      const [updated] = await db
        .update(marketplaceReturns)
        .set({
          status: 'APPROVED',
          resolutionNotes: params.notes?.trim() || null,
          resolvedByAdminId: params.adminId,
          updatedAt: new Date(),
        })
        .where(eq(marketplaceReturns.id, ret.id))
        .returning();
      return updated!;
    }

    // MARK_REFUNDED: claw back payout and mark order REFUNDED
    if (!params.refundUtr?.trim()) {
      throw AppError.validation('Refund UTR / reference is required to complete refund.');
    }

    await db.transaction(async (tx) => {
      await tx
        .update(marketplaceReturns)
        .set({
          status: 'REFUNDED',
          refundUtr: params.refundUtr!.trim().toUpperCase(),
          resolutionNotes: params.notes?.trim() || null,
          resolvedByAdminId: params.adminId,
          updatedAt: new Date(),
        })
        .where(eq(marketplaceReturns.id, ret.id));

      await tx
        .update(marketplaceOrders)
        .set({ status: 'REFUNDED', updatedAt: new Date() })
        .where(eq(marketplaceOrders.id, order.id));

      await tx
        .update(marketplacePayouts)
        .set({ status: 'CLAWED_BACK', updatedAt: new Date() })
        .where(eq(marketplacePayouts.orderId, order.id));

      await tx.insert(marketplaceLedgerEntries).values({
        sellerId: order.sellerId,
        orderId: order.id,
        entryType: 'REFUND_CLAWBACK',
        amountMinor: -order.netSellerPayableMinor,
        notes: `Return refunded (UTR: ${params.refundUtr!.trim().toUpperCase()})`,
      });
    });

    await emitMarketplaceNotification({
      gymId: order.gymId,
      recipientType: 'MEMBER',
      recipientId: order.memberId,
      type: 'MARKETPLACE_RETURN_REFUNDED',
      title: `Refund Sent for ${order.orderNumber}`,
      body: `Refund of ₹${(ret.refundAmountMinor / 100).toFixed(2)} processed (UTR: ${params.refundUtr}).`,
      payload: { entityType: 'ORDER', entityId: order.id },
      priority: 'HIGH',
    });

    return { returnId: ret.id, status: 'REFUNDED' };
  }

  /**
   * Verified Buyer Reviews (`DELIVERED`, `RETURN_WINDOW`, `SETTLED`).
   */
  async submitReview(
    gymId: string,
    memberId: string,
    dto: { orderId: string; productId: string; rating: number; title?: string; comment?: string }
  ) {
    if (!Number.isInteger(dto.rating) || dto.rating < 1 || dto.rating > 5) {
      throw AppError.validation('Rating must be between 1 and 5.');
    }

    const [order] = await db
      .select()
      .from(marketplaceOrders)
      .where(
        and(
          eq(marketplaceOrders.id, dto.orderId),
          eq(marketplaceOrders.gymId, gymId),
          eq(marketplaceOrders.memberId, memberId)
        )
      )
      .limit(1);
    if (!order) throw AppError.notFound('Order not found.');
    if (!['DELIVERED', 'RETURN_WINDOW', 'SETTLED'].includes(order.status)) {
      throw AppError.conflict('Only delivered orders can be reviewed.');
    }

    const [line] = await db
      .select()
      .from(marketplaceOrderItems)
      .where(
        and(
          eq(marketplaceOrderItems.orderId, order.id),
          eq(marketplaceOrderItems.productId, dto.productId)
        )
      )
      .limit(1);
    if (!line) throw AppError.validation('Product does not belong to this order.');

    const review = await db.transaction(async (tx) => {
      const [inserted] = await tx
        .insert(marketplaceReviews)
        .values({
          orderId: order.id,
          productId: dto.productId,
          memberId,
          rating: dto.rating,
          title: dto.title?.trim() || null,
          comment: dto.comment?.trim() || null,
        })
        .returning();

      const [agg] = await tx
        .select({
          cnt: sql<number>`COUNT(*)::int`,
          avg: sql<number>`ROUND(AVG(${marketplaceReviews.rating}) * 1000)::int`,
        })
        .from(marketplaceReviews)
        .where(
          and(
            eq(marketplaceReviews.productId, dto.productId),
            eq(marketplaceReviews.status, 'PUBLISHED')
          )
        );

      await tx
        .update(marketplaceProducts)
        .set({
          reviewCount: agg?.cnt ?? 1,
          avgRatingMilli: agg?.avg ?? dto.rating * 1000,
          updatedAt: new Date(),
        })
        .where(eq(marketplaceProducts.id, dto.productId));

      return inserted!;
    });

    return review;
  }

  /**
   * Create dispute (Member or Seller) with strict order ownership check (AUD-01).
   */
  async createDispute(params: {
    orderId: string;
    actorType: 'MEMBER' | 'SELLER';
    actorId: string;
    subject: string;
    description: string;
  }) {
    const [order] = await db
      .select()
      .from(marketplaceOrders)
      .where(eq(marketplaceOrders.id, params.orderId))
      .limit(1);
    if (!order) throw AppError.notFound('Order not found.');

    if (params.actorType === 'MEMBER' && order.memberId !== params.actorId) {
      throw AppError.notFound('Order not found.');
    }
    if (params.actorType === 'SELLER' && order.sellerId !== params.actorId) {
      throw AppError.notFound('Order not found.');
    }

    const [created] = await db
      .insert(marketplaceDisputes)
      .values({
        orderId: order.id,
        raisedByActorType: params.actorType,
        raisedById: params.actorId,
        subject: params.subject.trim(),
        description: params.description.trim(),
        status: 'OPEN',
      })
      .returning();
    return created!;
  }

  /**
   * Release payouts whose 7-day return hold has matured (`hold_until <= NOW()`) and have no open return/dispute.
   */
  async releaseMaturedPayoutHolds(): Promise<number> {
    const pool = getDatabasePool();
    const res = await pool.query(
      `UPDATE marketplace_payouts p
       SET status = 'ELIGIBLE', updated_at = NOW()
       WHERE p.status = 'HOLD_RETURN_WINDOW'
         AND p.hold_until <= NOW()
         AND NOT EXISTS (
           SELECT 1 FROM marketplace_returns r
           WHERE r.order_id = p.order_id AND r.status IN ('REQUESTED', 'APPROVED', 'PICKUP_SCHEDULED', 'RECEIVED', 'REFUND_PENDING')
         )
         AND NOT EXISTS (
           SELECT 1 FROM marketplace_disputes d
           WHERE d.order_id = p.order_id AND d.status IN ('OPEN', 'UNDER_REVIEW')
         )`
    );
    return res.rowCount || 0;
  }

  /**
   * Central Admin settles an eligible seller payout to seller's UPI or Bank and records Settlement UTR.
   */
  async adminSettlePayout(params: {
    payoutId: string;
    adminId: string;
    settlementMode: 'UPI' | 'IMPS' | 'NEFT';
    settlementUtr: string;
  }) {
    const utr = params.settlementUtr.trim().toUpperCase();
    if (utr.length < 6) {
      throw AppError.validation('Valid bank/UPI settlement UTR reference is required.');
    }

    const pool = getDatabasePool();
    const client = await pool.connect();
    try {
      await client.query('BEGIN');

      const res = await client.query<{
        id: string;
        seller_id: string;
        order_id: string | null;
        net_payable_minor: string;
        status: string;
        hold_until: Date | null;
      }>(`SELECT * FROM marketplace_payouts WHERE id = $1 FOR UPDATE`, [params.payoutId]);

      const payout = res.rows[0];
      if (!payout) throw AppError.notFound('Payout record not found.');
      if (!['ELIGIBLE', 'HOLD_RETURN_WINDOW'].includes(payout.status)) {
        throw AppError.conflict(`Payout in status '${payout.status}' cannot be settled.`);
      }
      if (payout.status === 'HOLD_RETURN_WINDOW' && payout.hold_until && new Date(payout.hold_until) > new Date()) {
        throw AppError.conflict('Return window hold period (7 days) has not matured yet.');
      }

      await client.query(
        `UPDATE marketplace_payouts
         SET status = 'SETTLED',
             settlement_mode = $2,
             settlement_utr = $3,
             initiated_by_admin_id = $4,
             settled_at = NOW(),
             updated_at = NOW()
         WHERE id = $1`,
        [payout.id, params.settlementMode, utr, params.adminId]
      );

      if (payout.order_id) {
        await client.query(
          `UPDATE marketplace_orders
           SET status = 'SETTLED',
               buyer_pii_redacted_at = NOW(),
               updated_at = NOW()
           WHERE id = $1`,
          [payout.order_id]
        );
      }

      await client.query(
        `INSERT INTO marketplace_ledger_entries (seller_id, order_id, payout_id, entry_type, amount_minor, notes)
         VALUES ($1, $2, $3, 'PAYOUT_DEBIT', $4, $5)`,
        [
          payout.seller_id,
          payout.order_id,
          payout.id,
          -Number(payout.net_payable_minor),
          `Settled via ${params.settlementMode} (UTR: ${utr})`,
        ]
      );

      await client.query('COMMIT');

      const [seller] = await db
        .select()
        .from(marketplaceSellers)
        .where(eq(marketplaceSellers.id, payout.seller_id))
        .limit(1);

      await emitMarketplaceNotification({
        gymId: seller?.gymId,
        recipientType: 'OWNER',
        recipientId: seller?.ownerUserId,
        type: 'MARKETPLACE_PAYOUT_SETTLED',
        title: `Payout Settled: ₹${(Number(payout.net_payable_minor) / 100).toFixed(2)}`,
        body: `Your marketplace settlement was transferred via ${params.settlementMode} (UTR: ${utr}).`,
        payload: { entityType: 'PAYOUT', entityId: payout.id, settlementUtr: utr },
        priority: 'HIGH',
      });

      return { payoutId: payout.id, status: 'SETTLED', settlementUtr: utr };
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  async getSellerPayoutSummary(sellerId: string) {
    await this.releaseMaturedPayoutHolds();

    const payouts = await db
      .select()
      .from(marketplacePayouts)
      .where(eq(marketplacePayouts.sellerId, sellerId))
      .orderBy(desc(marketplacePayouts.createdAt))
      .limit(50);

    const ledger = await db
      .select()
      .from(marketplaceLedgerEntries)
      .where(eq(marketplaceLedgerEntries.sellerId, sellerId))
      .orderBy(desc(marketplaceLedgerEntries.createdAt))
      .limit(50);

    const totals = payouts.reduce(
      (acc, p) => {
        if (p.status === 'HOLD_RETURN_WINDOW') acc.inHoldMinor += p.netPayableMinor;
        if (p.status === 'ELIGIBLE') acc.eligibleMinor += p.netPayableMinor;
        if (p.status === 'SETTLED') acc.settledMinor += p.netPayableMinor;
        acc.commissionTotalMinor += p.commissionMinor;
        return acc;
      },
      { inHoldMinor: 0, eligibleMinor: 0, settledMinor: 0, commissionTotalMinor: 0 }
    );

    return { totals, payouts, ledger };
  }
}

export const marketplaceFulfilmentService = new MarketplaceFulfilmentService();
