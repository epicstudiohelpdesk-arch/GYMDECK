/**
 * GymDeck Logistics Gateway (GLG) — Core Orchestration Service
 *
 * Handles:
 * - Provider authentication & health checks
 * - Multi-pickup-location registry (per seller / gym)
 * - Serviceability, volumetric weight & shipping rate comparison
 * - Multi-vendor order splitting & parent-order aggregation
 * - Idempotent shipment booking with durable operation recovery
 * - Pickup scheduling, label retrieval & strict seller/gym tenant isolation
 */

import * as crypto from 'crypto';
import { and, desc, eq, inArray } from 'drizzle-orm';
import { db } from '../../shared/database';
import {
  logisticsAuditLogs,
  logisticsCodTransactions,
  logisticsNdrRecords,
  logisticsOperationRecords,
  logisticsProviders,
  logisticsReturnShipments,
  logisticsRtoRecords,
  logisticsShipmentEvents,
  logisticsShipmentItems,
  logisticsShipments,
  marketplaceOrderItems,
  marketplaceOrders,
  marketplaceSellers,
  marketplaceShipments,
  sellerPickupLocations,
  shippingPolicies,
  shippingRateQuotes,
} from '../../shared/database/schema';
import { AppError } from '../../shared/errors';
import { config } from '../../shared/config';
import { emitMarketplaceNotification } from '../marketplace/notificationHelper';
import { marketplaceRealtimeHub } from '../marketplace/cacheAndEvents';
import { getLogisticsProvider } from './providerFactory';
import {
  AddPickupLocationRequest,
  CourierSelectionStrategy,
  NormalizedShipmentStatus,
  ShippingPolicyModel,
  calculateShippingCostBreakdown,
  calculateVolumetricWeightGrams,
  selectBestCourier,
} from './types';

function generateShipmentNumber(): string {
  const rand = crypto.randomBytes(3).toString('hex').toUpperCase();
  const datePart = new Date().toISOString().slice(2, 10).replace(/-/g, '');
  return `GD-SHP-${datePart}-${rand}`;
}

export class LogisticsGatewayService {
  async recordAudit(params: {
    actorType: 'CENTRAL_ADMIN' | 'SELLER' | 'OWNER' | 'SYSTEM' | 'WEBHOOK';
    actorId: string;
    action: string;
    resourceType: string;
    resourceId: string;
    metadata?: Record<string, unknown>;
  }) {
    await db.insert(logisticsAuditLogs).values({
      actorType: params.actorType,
      actorId: params.actorId,
      action: params.action,
      resourceType: params.resourceType,
      resourceId: params.resourceId,
      metadataJson: params.metadata ?? {},
    });
  }

  async testProviderHealth(providerKey: string = 'SHIPROCKET') {
    const provider = getLogisticsProvider(providerKey);
    const auth = await provider.authenticate();
    const healthStatus = auth.authenticated ? 'HEALTHY' : 'UNCONFIGURED';

    await db
      .insert(logisticsProviders)
      .values({
        providerKey: provider.key,
        displayName: provider.key === 'SHIPROCKET' ? 'Shiprocket Aggregator' : provider.key,
        mode: auth.mode,
        isActive: true,
        lastHealthCheckAt: new Date(),
        lastHealthStatus: healthStatus,
      })
      .onConflictDoUpdate({
        target: logisticsProviders.providerKey,
        set: {
          mode: auth.mode,
          lastHealthCheckAt: new Date(),
          lastHealthStatus: healthStatus,
          updatedAt: new Date(),
        },
      });

    return {
      providerKey: provider.key,
      authenticated: auth.authenticated,
      mode: auth.mode,
      liveBookingEnabled: config.SHIPROCKET_LIVE_BOOKING_ENABLED,
      expiresAt: auth.expiresAt ?? null,
    };
  }

  async getProviderPickupLocations(providerKey: string = 'SHIPROCKET') {
    const provider = getLogisticsProvider(providerKey);
    return provider.listPickupLocations();
  }

  async listSellerPickupLocations(sellerId?: string) {
    if (sellerId) {
      return db
        .select()
        .from(sellerPickupLocations)
        .where(eq(sellerPickupLocations.sellerId, sellerId))
        .orderBy(desc(sellerPickupLocations.isPrimary), desc(sellerPickupLocations.createdAt));
    }
    return db
      .select()
      .from(sellerPickupLocations)
      .orderBy(desc(sellerPickupLocations.createdAt));
  }

  async registerSellerPickupLocation(
    sellerId: string,
    input: AddPickupLocationRequest & {
      providerKey?: string;
      locationType?: 'PICKUP' | 'RETURN' | 'BOTH';
      isPrimary?: boolean;
    }
  ) {
    const [seller] = await db
      .select()
      .from(marketplaceSellers)
      .where(eq(marketplaceSellers.id, sellerId))
      .limit(1);
    if (!seller) throw AppError.notFound('Seller profile not found.');

    const providerKey = (input.providerKey || 'SHIPROCKET').toUpperCase();
    const provider = getLogisticsProvider(providerKey);
    const remote = await provider.addPickupLocation(input);

    if (input.isPrimary) {
      await db
        .update(sellerPickupLocations)
        .set({ isPrimary: false, updatedAt: new Date() })
        .where(eq(sellerPickupLocations.sellerId, sellerId));
    }

    const [saved] = await db
      .insert(sellerPickupLocations)
      .values({
        sellerId,
        gymId: seller.gymId,
        providerKey,
        providerLocationCode: input.pickupLocationCode.trim(),
        providerLocationId: remote.providerLocationId || null,
        locationType: input.locationType || 'BOTH',
        contactName: input.contactName.trim(),
        contactPhone: input.contactPhone.trim(),
        contactEmail: input.contactEmail.trim(),
        addressLine1: input.addressLine1.trim(),
        addressLine2: input.addressLine2?.trim() || null,
        city: input.city.trim(),
        state: input.state.trim(),
        country: input.country || 'India',
        pincode: input.pincode.trim(),
        verificationStatus: remote.verified ? 'VERIFIED' : 'PENDING',
        isPrimary: input.isPrimary ?? true,
        isActive: true,
      })
      .onConflictDoUpdate({
        target: [
          sellerPickupLocations.sellerId,
          sellerPickupLocations.providerKey,
          sellerPickupLocations.providerLocationCode,
        ],
        set: {
          providerLocationId: remote.providerLocationId || null,
          contactName: input.contactName.trim(),
          contactPhone: input.contactPhone.trim(),
          contactEmail: input.contactEmail.trim(),
          addressLine1: input.addressLine1.trim(),
          city: input.city.trim(),
          state: input.state.trim(),
          pincode: input.pincode.trim(),
          verificationStatus: remote.verified ? 'VERIFIED' : 'PENDING',
          updatedAt: new Date(),
        },
      })
      .returning();

    return saved!;
  }

  async getEffectiveShippingPolicy(gymId?: string | null) {
    const policies = await db
      .select()
      .from(shippingPolicies)
      .where(eq(shippingPolicies.isActive, true))
      .orderBy(desc(shippingPolicies.updatedAt));

    const gymSpecific = gymId ? policies.find((p) => p.gymId === gymId) : undefined;
    const global = policies.find((p) => p.policyKey === 'global_default') || policies.find((p) => !p.gymId);

    return (
      gymSpecific ||
      global || {
        policyKey: 'fallback_default',
        name: 'Default Shipping Policy',
        model: 'CONDITIONAL_FREE' as ShippingPolicyModel,
        flatRateMinor: 4900,
        freeShippingThresholdMinor: 149900,
        maxPlatformSubsidyMinor: 2500,
        sellerShareBps: 0,
        codFeeMinor: 2000,
        selectionStrategy: 'BALANCED' as CourierSelectionStrategy,
      }
    );
  }

  async checkServiceabilityAndCompareRates(params: {
    providerKey?: string;
    pickupPincode: string;
    deliveryPincode: string;
    weightGrams: number;
    lengthCm?: number;
    breadthCm?: number;
    heightCm?: number;
    isCod: boolean;
    orderSubtotalMinor?: number;
    strategy?: CourierSelectionStrategy;
    manualCourierId?: string;
    gymId?: string | null;
  }) {
    const providerKey = (params.providerKey || 'SHIPROCKET').toUpperCase();
    const provider = getLogisticsProvider(providerKey);

    const svc = await provider.checkServiceability({
      pickupPincode: params.pickupPincode,
      deliveryPincode: params.deliveryPincode,
      weightGrams: params.weightGrams,
      lengthCm: params.lengthCm ?? 15,
      breadthCm: params.breadthCm ?? 12,
      heightCm: params.heightCm ?? 10,
      isCod: params.isCod,
      declaredValueMinor: params.orderSubtotalMinor,
    });

    const policy = await this.getEffectiveShippingPolicy(params.gymId);
    const strategy = params.strategy || (policy.selectionStrategy as CourierSelectionStrategy) || 'BALANCED';
    const recommended = selectBestCourier(svc.couriers, strategy, params.manualCourierId);

    const costBreakdown = calculateShippingCostBreakdown({
      actualCourierCostMinor: recommended?.rateMinor ?? 0,
      orderSubtotalMinor: params.orderSubtotalMinor ?? 0,
      isCod: params.isCod,
      policy: {
        model: policy.model as ShippingPolicyModel,
        flatRateMinor: policy.flatRateMinor,
        freeShippingThresholdMinor: policy.freeShippingThresholdMinor,
        maxPlatformSubsidyMinor: policy.maxPlatformSubsidyMinor,
        sellerShareBps: policy.sellerShareBps,
        codFeeMinor: policy.codFeeMinor,
      },
    });

    const [quote] = await db
      .insert(shippingRateQuotes)
      .values({
        providerKey: svc.providerKey,
        pickupPincode: params.pickupPincode,
        deliveryPincode: params.deliveryPincode,
        actualWeightGrams: svc.actualWeightGrams,
        volumetricWeightGrams: svc.volumetricWeightGrams,
        chargeableWeightGrams: svc.chargeableWeightGrams,
        isCod: params.isCod,
        declaredValueMinor: params.orderSubtotalMinor ?? 0,
        recommendedCourierId: recommended?.courierId ?? null,
        recommendedCourierName: recommended?.courierName ?? null,
        quotedRateMinor: recommended?.rateMinor ?? 0,
        optionsJson: svc.couriers as unknown as Array<Record<string, unknown>>,
        expiresAt: new Date(Date.now() + 30 * 60 * 1000),
      })
      .returning();

    return {
      quoteId: quote!.id,
      expiresAt: quote!.expiresAt,
      ...svc,
      strategy,
      recommendedCourier: recommended,
      costBreakdown,
    };
  }

  /**
   * Idempotent shipment booking for a seller's order.
   * Uses `logistics_operation_records` so timeouts never create duplicate physical shipments.
   */
  async bookShipmentForSellerOrder(params: {
    orderId: string;
    sellerId: string;
    actorType: 'SELLER' | 'OWNER' | 'CENTRAL_ADMIN';
    actorId: string;
    providerKey?: string;
    courierCompanyId?: string;
    strategy?: CourierSelectionStrategy;
    weightGrams?: number;
    lengthCm?: number;
    breadthCm?: number;
    heightCm?: number;
    pickupLocationId?: string;
    idempotencyKey?: string;
  }) {
    const [order] = await db
      .select()
      .from(marketplaceOrders)
      .where(and(eq(marketplaceOrders.id, params.orderId), eq(marketplaceOrders.sellerId, params.sellerId)))
      .limit(1);

    if (!order) {
      throw AppError.notFound('Order not found for this seller.');
    }
    if (['CANCELLED', 'REFUNDED'].includes(order.status)) {
      throw AppError.conflict(`Cancelled/refunded orders cannot be booked for shipping.`);
    }

    // Check if shipment already exists for this order
    const [existingShipment] = await db
      .select()
      .from(logisticsShipments)
      .where(eq(logisticsShipments.orderId, order.id))
      .limit(1);

    if (existingShipment && existingShipment.awbNumber) {
      return { shipment: existingShipment, deduplicated: true };
    }

    const opKey = params.idempotencyKey || `BOOK:${order.id}`;
    const [existingOp] = await db
      .select()
      .from(logisticsOperationRecords)
      .where(eq(logisticsOperationRecords.idempotencyKey, opKey))
      .limit(1);

    if (existingOp && existingOp.status === 'COMPLETED' && existingOp.shipmentId) {
      const [recovered] = await db
        .select()
        .from(logisticsShipments)
        .where(eq(logisticsShipments.id, existingOp.shipmentId))
        .limit(1);
      if (recovered) return { shipment: recovered, deduplicated: true };
    }

    const providerKey = (params.providerKey || 'SHIPROCKET').toUpperCase();
    const provider = getLogisticsProvider(providerKey);

    // Record durable operation start
    await db
      .insert(logisticsOperationRecords)
      .values({
        idempotencyKey: opKey,
        operationType: 'CREATE_SHIPMENT',
        orderId: order.id,
        providerKey,
        status: 'IN_PROGRESS',
      })
      .onConflictDoNothing();

    const [seller] = await db
      .select()
      .from(marketplaceSellers)
      .where(eq(marketplaceSellers.id, params.sellerId))
      .limit(1);

    const pickupRows = await db
      .select()
      .from(sellerPickupLocations)
      .where(eq(sellerPickupLocations.sellerId, params.sellerId))
      .orderBy(desc(sellerPickupLocations.isPrimary));

    const pickupLoc =
      (params.pickupLocationId
        ? pickupRows.find((r) => r.id === params.pickupLocationId)
        : pickupRows[0]) || null;

    const pickupLocationCode = pickupLoc?.providerLocationCode || 'Primary';
    const pickupPincode = pickupLoc?.pincode || seller?.pincode || '700001';

    const items = await db
      .select()
      .from(marketplaceOrderItems)
      .where(eq(marketplaceOrderItems.orderId, order.id));

    const addr = (order.shippingAddressJson || {}) as Record<string, unknown>;
    const deliveryPincode = String(addr.pincode || '700001');
    const weightGrams = Math.max(100, params.weightGrams ?? 500);
    const lengthCm = Math.max(1, params.lengthCm ?? 15);
    const breadthCm = Math.max(1, params.breadthCm ?? 12);
    const heightCm = Math.max(1, params.heightCm ?? 10);
    const volWeight = calculateVolumetricWeightGrams(lengthCm, breadthCm, heightCm);
    const isCod = order.paymentMethod === 'PAY_AT_COUNTER' && order.fulfilmentMode !== 'GYM_PICKUP';

    // Rate selection
    const quote = await this.checkServiceabilityAndCompareRates({
      providerKey,
      pickupPincode,
      deliveryPincode,
      weightGrams,
      lengthCm,
      breadthCm,
      heightCm,
      isCod,
      orderSubtotalMinor: order.subtotalMinor,
      strategy: params.strategy ?? 'BALANCED',
      manualCourierId: params.courierCompanyId,
      gymId: order.gymId,
    });

    const chosenCourier =
      (params.courierCompanyId
        ? quote.couriers.find((c) => c.courierId === params.courierCompanyId)
        : quote.recommendedCourier) || quote.couriers[0];

    const shipmentNumber = existingShipment?.shipmentNumber || generateShipmentNumber();

    try {
      const createdRemote = await provider.createShipment({
        shipmentNumber,
        orderNumber: order.orderNumber,
        orderDateIso: order.createdAt.toISOString().slice(0, 10),
        pickupLocationCode,
        pickupPincode,
        buyerName: order.buyerName,
        buyerPhone: order.buyerPhone,
        shippingAddressLine1: String(addr.line1 || 'Gym Member Delivery Address'),
        shippingAddressLine2: addr.line2 ? String(addr.line2) : undefined,
        shippingCity: String(addr.city || 'Kolkata'),
        shippingState: String(addr.state || 'West Bengal'),
        shippingPincode: deliveryPincode,
        paymentMode: isCod ? 'COD' : 'PREPAID',
        subtotalMinor: order.subtotalMinor,
        codAmountMinor: isCod ? order.totalMinor : 0,
        weightGrams,
        lengthCm,
        breadthCm,
        heightCm,
        items: items.map((i) => ({
          name: i.titleSnapshot,
          sku: i.skuSnapshot,
          units: i.qty,
          sellingPriceMinor: i.unitPriceMinor,
          hsn: i.hsnSnapshot ?? undefined,
        })),
      });

      const assigned = createdRemote.awbNumber
        ? {
            awbNumber: createdRemote.awbNumber,
            courierCompanyId: createdRemote.courierCompanyId || chosenCourier?.courierId || '',
            courierName: createdRemote.courierName || chosenCourier?.courierName || 'Courier',
            trackingUrl: `https://shiprocket.co/tracking/${createdRemote.awbNumber}`,
          }
        : await provider.assignCourier(
            createdRemote.providerShipmentId,
            chosenCourier?.courierId
          );

      const label = await provider.generateLabel(createdRemote.providerShipmentId);

      const estimatedDeliveryAt = chosenCourier?.estimatedDays
        ? new Date(Date.now() + chosenCourier.estimatedDays * 86400_000)
        : null;

      const [savedShipment] = await db.transaction(async (tx) => {
        const [shp] = await tx
          .insert(logisticsShipments)
          .values({
            shipmentNumber,
            checkoutGroupId: order.checkoutGroupId,
            orderId: order.id,
            sellerId: order.sellerId,
            gymId: order.gymId,
            pickupLocationId: pickupLoc?.id ?? null,
            providerKey: createdRemote.providerKey,
            isMockShipment: createdRemote.isMock,
            providerOrderId: createdRemote.providerOrderId,
            providerShipmentId: createdRemote.providerShipmentId,
            awbNumber: assigned.awbNumber,
            courierCompanyId: assigned.courierCompanyId,
            courierName: assigned.courierName,
            trackingUrl: assigned.trackingUrl,
            labelUrl: label.labelUrl,
            manifestUrl: label.manifestUrl ?? null,
            normalizedStatus: label.labelUrl ? 'LABEL_GENERATED' : 'AWB_ASSIGNED',
            rawProviderStatus: 'AWB Assigned',
            paymentMode: isCod ? 'COD' : 'PREPAID',
            codAmountMinor: isCod ? order.totalMinor : 0,
            actualWeightGrams: weightGrams,
            lengthCm,
            breadthCm,
            heightCm,
            volumetricWeightGrams: volWeight,
            actualCourierCostMinor: chosenCourier?.rateMinor ?? quote.costBreakdown.actualCourierCostMinor,
            customerShippingChargeMinor: order.shippingMinor,
            sellerShippingShareMinor: quote.costBreakdown.sellerShippingShareMinor,
            platformSubsidyMinor: quote.costBreakdown.platformSubsidyMinor,
            codFeeMinor: quote.costBreakdown.codFeeMinor,
            estimatedDeliveryAt,
          })
          .returning();

        for (const item of items) {
          await tx.insert(logisticsShipmentItems).values({
            shipmentId: shp!.id,
            orderItemId: item.id,
            sku: item.skuSnapshot,
            title: item.titleSnapshot,
            qty: item.qty,
            unitPriceMinor: item.unitPriceMinor,
          });
        }

        await tx.insert(logisticsShipmentEvents).values({
          shipmentId: shp!.id,
          eventFingerprint: `CREATED:${shp!.id}`,
          normalizedStatus: shp!.normalizedStatus,
          rawProviderStatus: 'AWB Assigned',
          source: 'SYSTEM',
          activity: `Shipment booked (${assigned.courierName}) · AWB ${assigned.awbNumber}`,
          occurredAt: new Date(),
        });

        if (isCod) {
          await tx
            .insert(logisticsCodTransactions)
            .values({
              shipmentId: shp!.id,
              orderId: order.id,
              sellerId: order.sellerId,
              expectedCodMinor: order.totalMinor,
              codStatus: 'COD_PENDING',
            })
            .onConflictDoNothing();
        }

        await tx
          .insert(marketplaceShipments)
          .values({
            orderId: order.id,
            fulfilmentMode: order.fulfilmentMode,
            provider: createdRemote.providerKey,
            awbNumber: assigned.awbNumber,
            trackingUrl: assigned.trackingUrl,
            courierName: assigned.courierName,
            status: 'AWB_ASSIGNED',
          })
          .onConflictDoUpdate({
            target: marketplaceShipments.orderId,
            set: {
              provider: createdRemote.providerKey,
              awbNumber: assigned.awbNumber,
              trackingUrl: assigned.trackingUrl,
              courierName: assigned.courierName,
              status: 'AWB_ASSIGNED',
              updatedAt: new Date(),
            },
          });

        await tx
          .update(marketplaceOrders)
          .set({ status: 'PACKED', updatedAt: new Date() })
          .where(eq(marketplaceOrders.id, order.id));

        await tx
          .update(logisticsOperationRecords)
          .set({
            status: 'COMPLETED',
            shipmentId: shp!.id,
            providerRef: assigned.awbNumber,
            updatedAt: new Date(),
          })
          .where(eq(logisticsOperationRecords.idempotencyKey, opKey));

        return [shp!];
      });

      await this.recordAudit({
        actorType: params.actorType,
        actorId: params.actorId,
        action: 'logistics.shipment.booked',
        resourceType: 'LOGISTICS_SHIPMENT',
        resourceId: savedShipment.id,
        metadata: {
          orderId: order.id,
          awbNumber: savedShipment.awbNumber,
          isMock: savedShipment.isMockShipment,
        },
      });

      await emitMarketplaceNotification({
        gymId: order.gymId,
        recipientType: 'MEMBER',
        recipientId: order.memberId,
        type: 'MARKETPLACE_SHIPMENT_BOOKED',
        title: `Shipment Ready: ${order.orderNumber}`,
        body: `Your package has been assigned to ${assigned.courierName} (AWB: ${assigned.awbNumber}).`,
        payload: { entityType: 'ORDER', entityId: order.id, awbNumber: assigned.awbNumber },
      });

      marketplaceRealtimeHub.publish({
        type: 'order.updated',
        gymId: order.gymId,
        sellerId: order.sellerId,
        orderId: order.id,
        memberId: order.memberId,
        status: 'PACKED',
      });

      return { shipment: savedShipment, deduplicated: false };
    } catch (err) {
      await db
        .update(logisticsOperationRecords)
        .set({
          status: 'NEEDS_RECONCILIATION',
          errorMessage: err instanceof Error ? err.message : 'Shipment booking failed',
          updatedAt: new Date(),
        })
        .where(eq(logisticsOperationRecords.idempotencyKey, opKey));
      throw err;
    }
  }

  async schedulePickupForShipment(params: {
    shipmentId: string;
    sellerId?: string;
    actorType: 'SELLER' | 'OWNER' | 'CENTRAL_ADMIN';
    actorId: string;
  }) {
    const conditions = [eq(logisticsShipments.id, params.shipmentId)];
    if (params.sellerId) {
      conditions.push(eq(logisticsShipments.sellerId, params.sellerId));
    }

    const [shipment] = await db
      .select()
      .from(logisticsShipments)
      .where(and(...conditions))
      .limit(1);
    if (!shipment) throw AppError.notFound('Shipment not found.');

    const provider = getLogisticsProvider(shipment.providerKey);
    const pickup = await provider.schedulePickup(shipment.providerShipmentId || shipment.id);

    const [updated] = await db
      .update(logisticsShipments)
      .set({
        normalizedStatus: 'PICKUP_SCHEDULED',
        rawProviderStatus: 'Pickup Scheduled',
        pickupScheduledAt: pickup.pickupScheduledAt,
        updatedAt: new Date(),
      })
      .where(eq(logisticsShipments.id, shipment.id))
      .returning();

    await db
      .insert(logisticsShipmentEvents)
      .values({
        shipmentId: shipment.id,
        eventFingerprint: `PICKUP:${shipment.id}:${pickup.pickupScheduledAt.toISOString()}`,
        normalizedStatus: 'PICKUP_SCHEDULED',
        rawProviderStatus: 'Pickup Scheduled',
        source: 'SYSTEM',
        activity: `Courier pickup scheduled${pickup.pickupTokenNumber ? ` (Token: ${pickup.pickupTokenNumber})` : ''}`,
        occurredAt: new Date(),
      })
      .onConflictDoNothing();

    await this.recordAudit({
      actorType: params.actorType,
      actorId: params.actorId,
      action: 'logistics.pickup.scheduled',
      resourceType: 'LOGISTICS_SHIPMENT',
      resourceId: shipment.id,
    });

    return updated!;
  }

  async getParentCheckoutTracking(checkoutGroupId: string, memberId: string) {
    const orders = await db
      .select({
        order: marketplaceOrders,
        sellerName: marketplaceSellers.displayName,
      })
      .from(marketplaceOrders)
      .innerJoin(marketplaceSellers, eq(marketplaceOrders.sellerId, marketplaceSellers.id))
      .where(
        and(
          eq(marketplaceOrders.checkoutGroupId, checkoutGroupId),
          eq(marketplaceOrders.memberId, memberId)
        )
      );

    if (!orders.length) {
      throw AppError.notFound('Order checkout group not found for member.');
    }

    const orderIds = orders.map((o) => o.order.id);
    const shipments = await db
      .select()
      .from(logisticsShipments)
      .where(inArray(logisticsShipments.orderId, orderIds));

    const shipmentIds = shipments.map((s) => s.id);
    const events = shipmentIds.length
      ? await db
          .select()
          .from(logisticsShipmentEvents)
          .where(inArray(logisticsShipmentEvents.shipmentId, shipmentIds))
          .orderBy(desc(logisticsShipmentEvents.occurredAt))
      : [];

    const eventsByShipment = new Map<string, typeof events>();
    for (const ev of events) {
      const list = eventsByShipment.get(ev.shipmentId) || [];
      list.push(ev);
      eventsByShipment.set(ev.shipmentId, list);
    }

    const packages = orders.map((row) => {
      const shp = shipments.find((s) => s.orderId === row.order.id) || null;
      return {
        orderId: row.order.id,
        orderNumber: row.order.orderNumber,
        sellerId: row.order.sellerId,
        sellerName: row.sellerName,
        orderStatus: row.order.status,
        fulfilmentMode: row.order.fulfilmentMode,
        totalMinor: row.order.totalMinor,
        shippingMinor: row.order.shippingMinor,
        shipment: shp
          ? {
              ...shp,
              events: eventsByShipment.get(shp.id) || [],
            }
          : null,
      };
    });

    const deliveredCount = packages.filter(
      (p) => p.shipment?.normalizedStatus === 'DELIVERED' || p.orderStatus === 'DELIVERED'
    ).length;
    const parentAggregateStatus =
      deliveredCount === packages.length
        ? 'ALL_DELIVERED'
        : deliveredCount > 0
          ? 'PARTIALLY_DELIVERED'
          : packages.some((p) =>
                ['PICKED_UP', 'IN_TRANSIT', 'OUT_FOR_DELIVERY'].includes(
                  p.shipment?.normalizedStatus || ''
                )
              )
            ? 'IN_TRANSIT'
            : 'PROCESSING';

    return {
      checkoutGroupId,
      parentAggregateStatus,
      packageCount: packages.length,
      packages,
    };
  }

  async listShipmentsForSeller(sellerId: string) {
    const rows = await db
      .select({
        shipment: logisticsShipments,
        orderNumber: marketplaceOrders.orderNumber,
        buyerName: marketplaceOrders.buyerName,
      })
      .from(logisticsShipments)
      .innerJoin(marketplaceOrders, eq(logisticsShipments.orderId, marketplaceOrders.id))
      .where(eq(logisticsShipments.sellerId, sellerId))
      .orderBy(desc(logisticsShipments.createdAt));

    return rows.map((r) => ({
      ...r.shipment,
      orderNumber: r.orderNumber,
      buyerName: r.buyerName,
    }));
  }

  async getShipmentTimelineForSeller(shipmentId: string, sellerId: string) {
    const [shipment] = await db
      .select()
      .from(logisticsShipments)
      .where(
        and(eq(logisticsShipments.id, shipmentId), eq(logisticsShipments.sellerId, sellerId))
      )
      .limit(1);
    if (!shipment) throw AppError.notFound('Shipment not found for seller.');

    const [items, events] = await Promise.all([
      db
        .select()
        .from(logisticsShipmentItems)
        .where(eq(logisticsShipmentItems.shipmentId, shipment.id)),
      db
        .select()
        .from(logisticsShipmentEvents)
        .where(eq(logisticsShipmentEvents.shipmentId, shipment.id))
        .orderBy(desc(logisticsShipmentEvents.occurredAt)),
    ]);

    return { shipment, items, events };
  }

  async getCentralLogisticsOverview() {
    const [shipments, codRows, ndrRows, rtoRows, returnRows, providers] = await Promise.all([
      db.select().from(logisticsShipments),
      db.select().from(logisticsCodTransactions),
      db.select().from(logisticsNdrRecords),
      db.select().from(logisticsRtoRecords),
      db.select().from(logisticsReturnShipments),
      db.select().from(logisticsProviders),
    ]);

    const countStatus = (statuses: NormalizedShipmentStatus[]) =>
      shipments.filter((s) => statuses.includes(s.normalizedStatus as NormalizedShipmentStatus))
        .length;

    return {
      metrics: {
        totalShipments: shipments.length,
        awaitingPickup: countStatus([
          'SHIPMENT_CREATED',
          'AWB_ASSIGNED',
          'LABEL_GENERATED',
          'PICKUP_REQUESTED',
          'PICKUP_SCHEDULED',
        ]),
        inTransit: countStatus(['PICKED_UP', 'IN_TRANSIT', 'REACHED_DESTINATION']),
        outForDelivery: countStatus(['OUT_FOR_DELIVERY']),
        delivered: countStatus(['DELIVERED']),
        ndrPending: ndrRows.filter((n) => n.status === 'NDR_PENDING').length,
        rtoInitiated: rtoRows.filter((r) => ['RTO_INITIATED', 'RTO_IN_TRANSIT'].includes(r.rtoStatus))
          .length,
        codPendingReconciliation: codRows.filter((c) => c.codStatus !== 'COD_RECONCILED').length,
        returnsPending: returnRows.filter((r) => r.status !== 'RETURN_DELIVERED').length,
      },
      financials: {
        totalActualCourierCostMinor: shipments.reduce(
          (sum, s) => sum + s.actualCourierCostMinor,
          0
        ),
        totalCustomerShippingMinor: shipments.reduce(
          (sum, s) => sum + s.customerShippingChargeMinor,
          0
        ),
        totalPlatformSubsidyMinor: shipments.reduce((sum, s) => sum + s.platformSubsidyMinor, 0),
        totalSellerShippingShareMinor: shipments.reduce(
          (sum, s) => sum + s.sellerShippingShareMinor,
          0
        ),
        totalExpectedCodMinor: codRows.reduce((sum, c) => sum + c.expectedCodMinor, 0),
        totalRemittedCodMinor: codRows.reduce((sum, c) => sum + c.remittedMinor, 0),
      },
      providers,
    };
  }

  async listShipmentsForCentralAdmin(filters?: {
    search?: string;
    status?: string;
    sellerId?: string;
    courier?: string;
  }) {
    const rows = await db
      .select({
        shipment: logisticsShipments,
        orderNumber: marketplaceOrders.orderNumber,
        sellerName: marketplaceSellers.displayName,
      })
      .from(logisticsShipments)
      .innerJoin(marketplaceOrders, eq(logisticsShipments.orderId, marketplaceOrders.id))
      .innerJoin(marketplaceSellers, eq(logisticsShipments.sellerId, marketplaceSellers.id))
      .orderBy(desc(logisticsShipments.createdAt));

    let list = rows.map((r) => ({
      ...r.shipment,
      orderNumber: r.orderNumber,
      sellerName: r.sellerName,
    }));

    if (filters?.status && filters.status !== 'ALL') {
      list = list.filter((s) => s.normalizedStatus === filters.status);
    }
    if (filters?.sellerId && filters.sellerId !== 'ALL') {
      list = list.filter((s) => s.sellerId === filters.sellerId);
    }
    if (filters?.courier?.trim()) {
      const cq = filters.courier.trim().toLowerCase();
      list = list.filter((s) => (s.courierName || '').toLowerCase().includes(cq));
    }
    if (filters?.search?.trim()) {
      const q = filters.search.trim().toLowerCase();
      list = list.filter(
        (s) =>
          s.shipmentNumber.toLowerCase().includes(q) ||
          s.orderNumber.toLowerCase().includes(q) ||
          (s.awbNumber && s.awbNumber.toLowerCase().includes(q)) ||
          s.sellerName.toLowerCase().includes(q)
      );
    }

    return list;
  }

  async getCentralShipmentDetail(shipmentId: string) {
    const [shipment] = await db
      .select()
      .from(logisticsShipments)
      .where(eq(logisticsShipments.id, shipmentId))
      .limit(1);
    if (!shipment) throw AppError.notFound('Shipment not found.');

    const [items, events] = await Promise.all([
      db
        .select()
        .from(logisticsShipmentItems)
        .where(eq(logisticsShipmentItems.shipmentId, shipment.id)),
      db
        .select()
        .from(logisticsShipmentEvents)
        .where(eq(logisticsShipmentEvents.shipmentId, shipment.id))
        .orderBy(desc(logisticsShipmentEvents.occurredAt)),
    ]);

    return { shipment, items, events };
  }
}

export const logisticsGatewayService = new LogisticsGatewayService();
