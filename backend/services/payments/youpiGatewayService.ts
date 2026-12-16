/**
 * GymDeck Payments — YouPI-PG Gateway Adapter & Orchestration Service
 *
 * Integrates YouPI-PG (`/api/v1/payments`) into GymDeck's backend-authoritative
 * payment architecture for both Gym Invoices and Marketplace Shop orders.
 *
 * Security & Settlement Invariants:
 * - X-Merchant-Id and X-Merchant-Key never leave the backend.
 * - Amounts are derived strictly from DB records in integer minor units (paise).
 * - Webhooks verify `x-gateway-signature: sha256=<hex>` in constant time over rawBody.
 * - `OBSERVED_SUCCESS` is NOT a bank settlement; only `RECONCILED` with
 *   `settlementState === 'RECONCILED'` settles UPI payments.
 */

import * as crypto from 'crypto';
import { desc, eq } from 'drizzle-orm';
import { db, getDatabasePool } from '../../shared/database';
import {
  marketplacePayments,
  youpiPaymentSessions,
  youpiWebhookEvents,
} from '../../shared/database/schema';
import { config } from '../../shared/config';
import { AppError } from '../../shared/errors';
import { logger } from '../../shared/logging';
import { constantTimeCompare } from '../../shared/security/crypto';

export type YoupiPaymentMethod =
  | 'UPI'
  | 'MANUAL_UPI'
  | 'COD'
  | 'CASH_COUNTER'
  | 'CARD_COUNTER';

export type YoupiTargetType = 'INVOICE' | 'MARKETPLACE_PAYMENT';

export function formatPaiseToRupees(amountMinor: number): string {
  return (Math.max(0, Math.round(amountMinor)) / 100).toFixed(2);
}

export function verifyYoupiWebhookSignature(
  rawBody: Buffer | string,
  signatureHeader: string | undefined,
  secret: string = config.YOUPI_WEBHOOK_SECRET
): boolean {
  if (!secret) {
    return config.NODE_ENV !== 'production';
  }
  if (!signatureHeader) return false;
  const normalized = signatureHeader.trim();
  const providedHex = normalized.startsWith('sha256=')
    ? normalized.slice('sha256='.length)
    : normalized;
  if (!providedHex) return false;

  const bodyStr = typeof rawBody === 'string' ? rawBody : rawBody.toString('utf8');
  const expectedHex = crypto.createHmac('sha256', secret).update(bodyStr).digest('hex');
  return constantTimeCompare(providedHex.toLowerCase(), expectedHex.toLowerCase());
}

export class YoupiGatewayService {
  private get baseUrl(): string {
    return config.YOUPI_API_URL.replace(/\/+$/, '');
  }

  private isLiveConfigured(): boolean {
    return Boolean(
      config.YOUPI_ENABLED &&
        config.YOUPI_MODE !== 'mock' &&
        config.YOUPI_MERCHANT_ID?.trim() &&
        config.YOUPI_MERCHANT_API_KEY?.trim()
    );
  }

  async testGatewayHealth() {
    if (!config.YOUPI_ENABLED || config.YOUPI_MODE === 'mock') {
      return {
        enabled: config.YOUPI_ENABLED,
        mode: config.YOUPI_MODE.toUpperCase(),
        reachable: true,
        isMock: true,
        apiUrl: this.baseUrl,
      };
    }

    try {
      const res = await fetch(`${this.baseUrl}/health`, {
        method: 'GET',
        signal: AbortSignal.timeout(5000),
      });
      return {
        enabled: config.YOUPI_ENABLED,
        mode: config.YOUPI_MODE.toUpperCase(),
        reachable: res.ok,
        statusCode: res.status,
        isMock: false,
        apiUrl: this.baseUrl,
      };
    } catch (err) {
      return {
        enabled: config.YOUPI_ENABLED,
        mode: config.YOUPI_MODE.toUpperCase(),
        reachable: false,
        isMock: false,
        apiUrl: this.baseUrl,
        error: err instanceof Error ? err.message : 'Unable to reach YouPI-PG',
      };
    }
  }

  async createSessionForTarget(params: {
    gymId: string;
    targetType: YoupiTargetType;
    targetId: string;
    method?: YoupiPaymentMethod;
    returnUrl?: string;
    idempotencyKey?: string;
  }) {
    const idempotencyKey =
      params.idempotencyKey || `YOUPI:${params.targetType}:${params.targetId}`;

    // Idempotent return if session already exists
    const [existing] = await db
      .select()
      .from(youpiPaymentSessions)
      .where(eq(youpiPaymentSessions.idempotencyKey, idempotencyKey))
      .limit(1);

    if (existing) {
      return { session: existing, deduplicated: true };
    }

    // Resolve authoritative amount & orderId from GymDeck DB (never trust client amount)
    let amountMinor = 0;
    let orderId = '';
    if (params.targetType === 'MARKETPLACE_PAYMENT') {
      const [mpPay] = await db
        .select()
        .from(marketplacePayments)
        .where(eq(marketplacePayments.id, params.targetId))
        .limit(1);
      if (!mpPay || mpPay.gymId !== params.gymId) {
        throw AppError.notFound('Marketplace payment record not found.');
      }
      amountMinor = mpPay.amountMinor;
      orderId = `MP-${mpPay.checkoutGroupId.slice(0, 8).toUpperCase()}`;
    } else {
      const pool = getDatabasePool();
      const invRes = await pool.query(
        `SELECT id, invoice_number, total_minor, paid_minor, status
         FROM invoices WHERE id = $1 AND gym_id = $2`,
        [params.targetId, params.gymId]
      );
      const inv = invRes.rows[0];
      if (!inv) throw AppError.notFound('Invoice not found for this gym.');
      const outstanding = Math.max(0, Number(inv.total_minor) - Number(inv.paid_minor || 0));
      if (outstanding <= 0) {
        throw AppError.conflict('Invoice has no outstanding balance.');
      }
      amountMinor = outstanding;
      orderId = String(inv.invoice_number || inv.id);
    }

    let effectiveMethod: YoupiPaymentMethod = params.method || 'UPI';
    const returnUrl = params.returnUrl || config.YOUPI_RETURN_URL;
    const isMock = !this.isLiveConfigured();

    let youpiPaymentId: string;
    let checkoutUrl: string;
    let status = 'INITIATED';

    if (isMock) {
      youpiPaymentId = `youpi_mock_${crypto.randomUUID().slice(0, 12)}`;
      checkoutUrl = `${this.baseUrl}/checkout/${youpiPaymentId}`;
    } else {
      const requestBody = (reqMethod: YoupiPaymentMethod) => ({
        orderId,
        amount: formatPaiseToRupees(amountMinor),
        currency: 'INR',
        method: reqMethod,
        returnUrl,
        metadata: {
          source: 'GYMDECK',
          gymId: params.gymId,
          targetType: params.targetType,
          targetId: params.targetId,
        },
      });

      const sendCreate = async (reqMethod: YoupiPaymentMethod, idemKey: string) => {
        const res = await fetch(`${this.baseUrl}/api/v1/payments`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'X-Merchant-Id': config.YOUPI_MERCHANT_ID.trim(),
            'X-Merchant-Key': config.YOUPI_MERCHANT_API_KEY,
            'Idempotency-Key': idemKey,
          },
          body: JSON.stringify(requestBody(reqMethod)),
          signal: AbortSignal.timeout(12000),
        });
        const parsed = (await res.json().catch(() => ({}))) as Record<string, unknown>;
        return { res, parsed };
      };

      let { res, parsed } = await sendCreate(effectiveMethod, idempotencyKey);

      // In local sandbox mode without a paired SMS observer phone, fall back to MANUAL_UPI
      // so the real YouPI Checkout Portal (http://localhost:7000) still opens for testing.
      if (
        !res.ok &&
        res.status === 503 &&
        parsed.code === 'OBSERVERS_UNHEALTHY' &&
        effectiveMethod === 'UPI' &&
        config.YOUPI_MODE === 'sandbox' &&
        config.NODE_ENV !== 'production'
      ) {
        effectiveMethod = 'MANUAL_UPI';
        ({ res, parsed } = await sendCreate(effectiveMethod, `${idempotencyKey}:MANUAL`));
      }

      if (!res.ok) {
        const errMsg =
          (typeof parsed.error === 'string' && parsed.error) ||
          (typeof parsed.message === 'string' && parsed.message) ||
          `YouPI-PG returned ${res.status}`;
        throw new AppError('INTERNAL_ERROR', `YouPI-PG: ${errMsg}`, 502, true);
      }

      youpiPaymentId = String(parsed.paymentId || '');
      checkoutUrl = String(parsed.checkoutUrl || `${this.baseUrl}/checkout/${youpiPaymentId}`);
      status = String(parsed.status || 'INITIATED');
    }

    const [saved] = await db
      .insert(youpiPaymentSessions)
      .values({
        gymId: params.gymId,
        targetType: params.targetType,
        targetId: params.targetId,
        orderId,
        youpiPaymentId,
        idempotencyKey,
        amountMinor,
        currency: 'INR',
        method: effectiveMethod,
        status,
        settlementState: 'NOT_RECONCILED',
        checkoutUrl,
        isMock,
        metaJson: { returnUrl },
      })
      .returning();

    return { session: saved!, deduplicated: false };
  }

  async syncSessionStatus(youpiPaymentId: string) {
    const [session] = await db
      .select()
      .from(youpiPaymentSessions)
      .where(eq(youpiPaymentSessions.youpiPaymentId, youpiPaymentId))
      .limit(1);
    if (!session) throw AppError.notFound('YouPI payment session not found.');

    if (session.isMock || !this.isLiveConfigured()) {
      return session;
    }

    const res = await fetch(`${this.baseUrl}/api/v1/payments/${encodeURIComponent(youpiPaymentId)}`, {
      method: 'GET',
      headers: {
        'X-Merchant-Id': config.YOUPI_MERCHANT_ID.trim(),
        'X-Merchant-Key': config.YOUPI_MERCHANT_API_KEY,
      },
      signal: AbortSignal.timeout(10000),
    });

    if (!res.ok) return session;
    const remote = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    const nextStatus = String(remote.status || session.status);
    const nextSettlement = String(remote.settlementState || session.settlementState);

    const updated = (
      await db
        .update(youpiPaymentSessions)
        .set({
          status: nextStatus,
          settlementState: nextSettlement,
          utr: typeof remote.utr === 'string' ? remote.utr : session.utr,
          completedAt:
            typeof remote.completedAt === 'string' && !Number.isNaN(Date.parse(remote.completedAt))
              ? new Date(remote.completedAt)
              : session.completedAt,
          updatedAt: new Date(),
        })
        .where(eq(youpiPaymentSessions.id, session.id))
        .returning()
    )[0]!;

    if (nextStatus === 'RECONCILED' && nextSettlement === 'RECONCILED') {
      await this.applyAuthoritativeSettlement(updated, typeof remote.utr === 'string' ? remote.utr : updated.utr);
    }

    return updated;
  }

  private async applyAuthoritativeSettlement(
    session: { id: string; gymId: string; targetType: string; targetId: string },
    utr: string | null
  ) {
    if (session.targetType === 'MARKETPLACE_PAYMENT') {
      const { marketplaceOrderService } = await import('../marketplace/orderService.js');
      await marketplaceOrderService.commitReconciledGatewayPayment(session.targetId, utr);
    } else if (session.targetType === 'INVOICE') {
      const pool = getDatabasePool();
      await pool.query(
        `UPDATE invoices
         SET paid_minor = total_minor, status = 'PAID', paid_at = NOW(), updated_at = NOW()
         WHERE id = $1 AND gym_id = $2`,
        [session.targetId, session.gymId]
      );
    }
  }

  async handleWebhook(params: {
    rawBody: Buffer | string;
    signatureHeader?: string;
    payload: Record<string, unknown>;
  }) {
    const sigValid = verifyYoupiWebhookSignature(params.rawBody, params.signatureHeader);
    if (!sigValid) {
      throw AppError.unauthorized('Invalid YouPI-PG webhook signature.');
    }

    const eventName = String(params.payload.event || params.payload.status || 'UNKNOWN').toUpperCase();
    const youpiPaymentId = String(params.payload.paymentId || '').trim();
    const settlementState = String(params.payload.settlementState || 'NOT_RECONCILED').toUpperCase();
    const utr = params.payload.utr ? String(params.payload.utr).trim() : null;
    const deliveryId = params.payload.deliveryId
      ? String(params.payload.deliveryId)
      : crypto
          .createHash('sha256')
          .update(`${youpiPaymentId}|${eventName}|${settlementState}|${utr ?? ''}`)
          .digest('hex')
          .slice(0, 48);

    const inserted = await db
      .insert(youpiWebhookEvents)
      .values({
        eventKey: deliveryId,
        youpiPaymentId: youpiPaymentId || null,
        eventName,
        settlementState,
        signatureValid: true,
        processingStatus: 'RECEIVED',
        payloadJson: params.payload,
      })
      .onConflictDoNothing({ target: youpiWebhookEvents.eventKey })
      .returning();

    if (inserted.length === 0) {
      return { received: true, deduplicated: true, eventKey: deliveryId };
    }

    const hookRow = inserted[0]!;
    try {
      const [session] = youpiPaymentId
        ? await db
            .select()
            .from(youpiPaymentSessions)
            .where(eq(youpiPaymentSessions.youpiPaymentId, youpiPaymentId))
            .limit(1)
        : [];

      if (session) {
        const isAuthoritativelyReconciled =
          eventName === 'RECONCILED' && settlementState === 'RECONCILED';

        await db
          .update(youpiPaymentSessions)
          .set({
            status: eventName,
            settlementState,
            utr: utr ?? session.utr,
            completedAt: isAuthoritativelyReconciled ? new Date() : session.completedAt,
            updatedAt: new Date(),
          })
          .where(eq(youpiPaymentSessions.id, session.id));

        if (isAuthoritativelyReconciled) {
          await this.applyAuthoritativeSettlement(session, utr ?? session.utr);
        } else if (session.targetType === 'MARKETPLACE_PAYMENT' && eventName === 'MANUAL_REVIEW' && utr) {
          await db
            .update(marketplacePayments)
            .set({
              status: 'UNDER_REVIEW',
              utrReference: utr,
              updatedAt: new Date(),
            })
            .where(eq(marketplacePayments.id, session.targetId));
        }
      } else {
        logger.warn(`[YouPI-PG] Webhook received for unknown paymentId ${youpiPaymentId}`);
      }

      await db
        .update(youpiWebhookEvents)
        .set({ processingStatus: 'PROCESSED', processedAt: new Date() })
        .where(eq(youpiWebhookEvents.id, hookRow.id));

      return {
        received: true,
        deduplicated: false,
        eventKey: deliveryId,
        eventName,
        settlementState,
      };
    } catch (err) {
      await db
        .update(youpiWebhookEvents)
        .set({
          processingStatus: 'FAILED',
          errorMessage: err instanceof Error ? err.message : 'YouPI webhook processing error',
        })
        .where(eq(youpiWebhookEvents.id, hookRow.id));
      throw err;
    }
  }

  async getCentralOverview() {
    const [health, sessions, webhooks] = await Promise.all([
      this.testGatewayHealth(),
      db.select().from(youpiPaymentSessions).orderBy(desc(youpiPaymentSessions.createdAt)).limit(50),
      db.select().from(youpiWebhookEvents).orderBy(desc(youpiWebhookEvents.receivedAt)).limit(50),
    ]);

    return {
      health,
      metrics: {
        totalSessions: sessions.length,
        reconciledCount: sessions.filter(
          (s) => s.status === 'RECONCILED' && s.settlementState === 'RECONCILED'
        ).length,
        observedPendingCount: sessions.filter((s) => s.status === 'OBSERVED_SUCCESS').length,
        manualReviewCount: sessions.filter((s) => s.status === 'MANUAL_REVIEW').length,
        webhookEventsCount: webhooks.length,
      },
      sessions,
      webhooks,
    };
  }
}

export const youpiGatewayService = new YoupiGatewayService();
