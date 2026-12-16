/**
 * GymDeck Logistics Gateway (GLG) — Webhook Ingestion, Deduplication & Tracking Reconciliation
 */

import * as crypto from 'crypto';
import { and, desc, eq, inArray, lt } from 'drizzle-orm';
import { db } from '../../shared/database';
import {
  logisticsCodTransactions,
  logisticsNdrRecords,
  logisticsRtoRecords,
  logisticsShipmentEvents,
  logisticsShipments,
  logisticsWebhookEvents,
  marketplaceOrders,
  marketplaceShipments,
} from '../../shared/database/schema';
import { AppError } from '../../shared/errors';
import { config } from '../../shared/config';
import { logger } from '../../shared/logging';
import { emitMarketplaceNotification } from '../marketplace/notificationHelper';
import { marketplaceRealtimeHub } from '../marketplace/cacheAndEvents';
import { getLogisticsProvider } from './providerFactory';
import {
  NormalizedShipmentStatus,
  canTransitionShipmentStatus,
} from './types';

export class LogisticsWebhookAndTrackingService {
  async ingestWebhook(params: {
    providerKey: string;
    rawBody: Buffer | string;
    headers: Record<string, string | undefined>;
    payload: Record<string, unknown>;
  }) {
    const provider = getLogisticsProvider(params.providerKey);
    const verified = provider.verifyWebhook(params.rawBody, params.headers);
    if (!verified) {
      throw AppError.unauthorized(`Invalid ${provider.key} webhook security token.`);
    }

    const normalized = provider.normalizeWebhook(params.payload);

    // Store raw event atomically with deduplication on (provider_key, event_key)
    const inserted = await db
      .insert(logisticsWebhookEvents)
      .values({
        providerKey: provider.key,
        eventKey: normalized.eventKey,
        awbNumber: normalized.awbNumber,
        providerShipmentId: normalized.providerShipmentId ?? null,
        processingStatus: 'RECEIVED',
        payloadJson: params.payload,
      })
      .onConflictDoNothing({
        target: [logisticsWebhookEvents.providerKey, logisticsWebhookEvents.eventKey],
      })
      .returning();

    if (inserted.length === 0) {
      return { accepted: true, deduplicated: true, eventKey: normalized.eventKey };
    }

    const webhookEventRow = inserted[0]!;
    try {
      await this.applyTrackingUpdate({
        awbNumber: normalized.awbNumber,
        providerShipmentId: normalized.providerShipmentId,
        nextStatus: normalized.normalizedStatus,
        rawStatus: normalized.rawStatus,
        rawStatusCode: normalized.rawStatusCode,
        location: normalized.location,
        activity: normalized.activity,
        occurredAt: normalized.occurredAt,
        estimatedDeliveryAt: normalized.estimatedDeliveryAt,
        ndrReason: normalized.ndrReason,
        source: 'WEBHOOK',
        rawPayload: params.payload,
      });

      await db
        .update(logisticsWebhookEvents)
        .set({ processingStatus: 'PROCESSED', processedAt: new Date() })
        .where(eq(logisticsWebhookEvents.id, webhookEventRow.id));

      return {
        accepted: true,
        deduplicated: false,
        eventKey: normalized.eventKey,
        normalizedStatus: normalized.normalizedStatus,
      };
    } catch (err) {
      const nextRetry = webhookEventRow.retryCount + 1;
      await db
        .update(logisticsWebhookEvents)
        .set({
          processingStatus: nextRetry >= 5 ? 'DEAD_LETTER' : 'FAILED',
          retryCount: nextRetry,
          errorMessage: err instanceof Error ? err.message : 'Webhook processing failed',
        })
        .where(eq(logisticsWebhookEvents.id, webhookEventRow.id));
      throw err;
    }
  }

  async applyTrackingUpdate(params: {
    awbNumber: string;
    providerShipmentId?: string;
    nextStatus: NormalizedShipmentStatus;
    rawStatus: string;
    rawStatusCode?: string;
    location?: string;
    activity?: string;
    occurredAt: Date;
    estimatedDeliveryAt?: Date | null;
    ndrReason?: string;
    source: 'WEBHOOK' | 'POLLING' | 'ADMIN';
    rawPayload: Record<string, unknown>;
  }) {
    const [shipment] = await db
      .select()
      .from(logisticsShipments)
      .where(eq(logisticsShipments.awbNumber, params.awbNumber))
      .limit(1);

    if (!shipment) {
      logger.warn(`[Logistics][Tracking] Received event for unknown AWB ${params.awbNumber}`);
      return { applied: false, reason: 'SHIPMENT_NOT_FOUND' };
    }

    const currentStatus = shipment.normalizedStatus as NormalizedShipmentStatus;
    const allowed = canTransitionShipmentStatus(currentStatus, params.nextStatus);

    const fingerprint = crypto
      .createHash('sha256')
      .update(
        `${shipment.id}|${params.nextStatus}|${params.rawStatus}|${params.occurredAt.toISOString()}|${params.activity || ''}`
      )
      .digest('hex')
      .slice(0, 48);

    // Always store chronological audit event (idempotent on fingerprint)
    await db
      .insert(logisticsShipmentEvents)
      .values({
        shipmentId: shipment.id,
        eventFingerprint: fingerprint,
        normalizedStatus: params.nextStatus,
        rawProviderStatus: params.rawStatus,
        rawProviderStatusCode: params.rawStatusCode ?? null,
        source: params.source,
        location: params.location ?? null,
        activity: params.activity ?? params.rawStatus,
        occurredAt: params.occurredAt,
        rawPayloadJson: params.rawPayload,
      })
      .onConflictDoNothing();

    if (!allowed) {
      return { applied: false, reason: `OUT_OF_ORDER_GUARD_${currentStatus}_TO_${params.nextStatus}` };
    }

    const patch: Partial<typeof logisticsShipments.$inferInsert> = {
      normalizedStatus: params.nextStatus,
      rawProviderStatus: params.rawStatus,
      rawProviderStatusCode: params.rawStatusCode ?? null,
      lastTrackedAt: new Date(),
      ...(params.source === 'WEBHOOK' ? { lastWebhookAt: new Date() } : {}),
      ...(params.estimatedDeliveryAt ? { estimatedDeliveryAt: params.estimatedDeliveryAt } : {}),
      ...(params.nextStatus === 'PICKED_UP' && !shipment.pickedUpAt
        ? { pickedUpAt: params.occurredAt }
        : {}),
      ...(params.nextStatus === 'DELIVERED' && !shipment.deliveredAt
        ? { deliveredAt: params.occurredAt }
        : {}),
      updatedAt: new Date(),
    };

    await db
      .update(logisticsShipments)
      .set(patch)
      .where(eq(logisticsShipments.id, shipment.id));

    // Sync parent marketplace_orders & marketplace_shipments
    const [order] = await db
      .select()
      .from(marketplaceOrders)
      .where(eq(marketplaceOrders.id, shipment.orderId))
      .limit(1);

    if (order) {
      if (['PICKED_UP', 'IN_TRANSIT', 'REACHED_DESTINATION', 'OUT_FOR_DELIVERY'].includes(params.nextStatus)) {
        if (!['DELIVERED', 'SETTLED', 'CANCELLED', 'REFUNDED'].includes(order.status)) {
          await db
            .update(marketplaceOrders)
            .set({ status: 'SHIPPED', updatedAt: new Date() })
            .where(eq(marketplaceOrders.id, order.id));
        }
      } else if (params.nextStatus === 'DELIVERED') {
        await db
          .update(marketplaceOrders)
          .set({
            status: 'DELIVERED',
            deliveredAt: params.occurredAt,
            returnWindowEndsAt: new Date(params.occurredAt.getTime() + 7 * 86400_000),
            updatedAt: new Date(),
          })
          .where(eq(marketplaceOrders.id, order.id));

        if (shipment.paymentMode === 'COD') {
          await db
            .update(logisticsCodTransactions)
            .set({
              codStatus: 'COD_COLLECTED',
              collectedMinor: shipment.codAmountMinor,
              collectedAt: params.occurredAt,
              updatedAt: new Date(),
            })
            .where(
              and(
                eq(logisticsCodTransactions.shipmentId, shipment.id),
                eq(logisticsCodTransactions.codStatus, 'COD_PENDING')
              )
            );
        }
      }

      await db
        .update(marketplaceShipments)
        .set({
          status: params.nextStatus,
          lastWebhookAt: params.source === 'WEBHOOK' ? new Date() : undefined,
          updatedAt: new Date(),
        })
        .where(eq(marketplaceShipments.orderId, order.id));

      // Create NDR or RTO records automatically
      if (params.nextStatus === 'NDR_PENDING' || params.nextStatus === 'UNDELIVERED') {
        await db.insert(logisticsNdrRecords).values({
          shipmentId: shipment.id,
          orderId: order.id,
          sellerId: order.sellerId,
          ndrReason: params.ndrReason || params.activity || params.rawStatus,
          status: 'NDR_PENDING',
        });
      }

      if (params.nextStatus === 'RTO_INITIATED') {
        await db
          .insert(logisticsRtoRecords)
          .values({
            shipmentId: shipment.id,
            orderId: order.id,
            sellerId: order.sellerId,
            rtoReason: params.activity || params.rawStatus,
            rtoStatus: 'RTO_INITIATED',
          })
          .onConflictDoNothing();
      }

      await emitMarketplaceNotification({
        gymId: order.gymId,
        recipientType: 'MEMBER',
        recipientId: order.memberId,
        type: `LOGISTICS_${params.nextStatus}`,
        title: `Order ${order.orderNumber}: ${params.nextStatus.replace(/_/g, ' ')}`,
        body: params.activity || `Shipment status updated to ${params.rawStatus}.`,
        payload: {
          entityType: 'ORDER',
          entityId: order.id,
          awbNumber: shipment.awbNumber,
          normalizedStatus: params.nextStatus,
        },
      });

      marketplaceRealtimeHub.publish({
        type: 'order.updated',
        gymId: order.gymId,
        sellerId: order.sellerId,
        orderId: order.id,
        memberId: order.memberId,
        status: params.nextStatus,
      });
    }

    return { applied: true, normalizedStatus: params.nextStatus };
  }

  /**
   * Background fallback worker: polls active shipments with stale tracking (> 15 mins).
   */
  async reconcileStaleShipments(limit: number = 15): Promise<number> {
    const staleBefore = new Date(Date.now() - 15 * 60 * 1000);
    const activeStatuses: NormalizedShipmentStatus[] = [
      'AWB_ASSIGNED',
      'LABEL_GENERATED',
      'PICKUP_SCHEDULED',
      'PICKED_UP',
      'IN_TRANSIT',
      'REACHED_DESTINATION',
      'OUT_FOR_DELIVERY',
      'NDR_PENDING',
      'RTO_INITIATED',
      'RTO_IN_TRANSIT',
    ];

    const stale = await db
      .select()
      .from(logisticsShipments)
      .where(
        and(
          inArray(logisticsShipments.normalizedStatus, activeStatuses),
          lt(logisticsShipments.updatedAt, staleBefore)
        )
      )
      .orderBy(desc(logisticsShipments.updatedAt))
      .limit(limit);

    let updatedCount = 0;
    for (const shp of stale) {
      if (!shp.awbNumber) continue;
      try {
        const provider = getLogisticsProvider(shp.providerKey);
        const tracking = await provider.trackShipment(shp.awbNumber);
        const res = await this.applyTrackingUpdate({
          awbNumber: shp.awbNumber,
          nextStatus: tracking.currentStatus,
          rawStatus: tracking.rawStatus,
          activity: tracking.events[0]?.activity,
          location: tracking.events[0]?.location,
          occurredAt: tracking.events[0]?.occurredAt ?? new Date(),
          estimatedDeliveryAt: tracking.estimatedDeliveryAt,
          source: 'POLLING',
          rawPayload: { polledAt: new Date().toISOString(), eventsCount: tracking.events.length },
        });
        if (res.applied) updatedCount += 1;
      } catch (err) {
        logger.warn(`[Logistics][Worker] Reconciliation failed for ${shp.awbNumber}`, {
          error: err instanceof Error ? err.message : String(err),
        });
      }
    }
    return updatedCount;
  }
}

export const logisticsWebhookAndTrackingService = new LogisticsWebhookAndTrackingService();

let workerTimer: NodeJS.Timeout | null = null;

export function startLogisticsReconciliationWorker(): void {
  if (workerTimer) return;
  const intervalMs = config.LOGISTICS_RECONCILIATION_INTERVAL_MS;
  workerTimer = setInterval(() => {
    void logisticsWebhookAndTrackingService.reconcileStaleShipments().catch((err) => {
      logger.error('[Logistics][Worker] Tick error', err);
    });
  }, intervalMs);
  workerTimer.unref();
  logger.info(`[Logistics][Worker] Tracking reconciliation worker started (${intervalMs}ms).`);
}

export function stopLogisticsReconciliationWorker(): void {
  if (workerTimer) {
    clearInterval(workerTimer);
    workerTimer = null;
  }
}
