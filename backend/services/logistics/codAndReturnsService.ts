/**
 * GymDeck Logistics Gateway (GLG) — COD Reconciliation, NDR, RTO, Returns & Policies
 */

import { and, desc, eq, sql } from 'drizzle-orm';
import { db } from '../../shared/database';
import {
  logisticsCodTransactions,
  logisticsNdrRecords,
  logisticsReturnShipments,
  logisticsRtoRecords,
  logisticsShipments,
  marketplaceOrderItems,
  marketplaceOrders,
  marketplaceProductVariants,
  marketplaceReturns,
  marketplaceSellers,
  shippingPolicies,
} from '../../shared/database/schema';
import { AppError } from '../../shared/errors';
import { getLogisticsProvider } from './providerFactory';
import { CourierSelectionStrategy, ShippingPolicyModel } from './types';

export class LogisticsCodAndReturnsService {
  async listCodTransactions(statusFilter?: string) {
    const rows = await db
      .select({
        cod: logisticsCodTransactions,
        orderNumber: marketplaceOrders.orderNumber,
        sellerName: marketplaceSellers.displayName,
      })
      .from(logisticsCodTransactions)
      .innerJoin(marketplaceOrders, eq(logisticsCodTransactions.orderId, marketplaceOrders.id))
      .innerJoin(marketplaceSellers, eq(logisticsCodTransactions.sellerId, marketplaceSellers.id))
      .orderBy(desc(logisticsCodTransactions.createdAt));

    const filtered =
      statusFilter && statusFilter !== 'ALL'
        ? rows.filter((r) => r.cod.codStatus === statusFilter)
        : rows;

    return filtered.map((r) => ({
      ...r.cod,
      orderNumber: r.orderNumber,
      sellerName: r.sellerName,
    }));
  }

  async recordCodRemittance(params: {
    codTransactionId: string;
    remittedMinor: number;
    providerFeeMinor?: number;
    remittanceRef: string;
    notes?: string;
  }) {
    const [existing] = await db
      .select()
      .from(logisticsCodTransactions)
      .where(eq(logisticsCodTransactions.id, params.codTransactionId))
      .limit(1);
    if (!existing) throw AppError.notFound('COD transaction record not found.');

    const fee = Math.max(0, Math.round(params.providerFeeMinor ?? 0));
    const remitted = Math.max(0, Math.round(params.remittedMinor));
    const variance = existing.expectedCodMinor - (remitted + fee);
    const nextStatus = variance === 0 ? 'COD_RECONCILED' : 'COD_DISPUTED';

    const [updated] = await db
      .update(logisticsCodTransactions)
      .set({
        remittedMinor: remitted,
        providerFeeMinor: fee,
        varianceMinor: variance,
        remittanceRef: params.remittanceRef.trim(),
        codStatus: nextStatus,
        remittedAt: new Date(),
        reconciledAt: variance === 0 ? new Date() : null,
        notes: params.notes?.trim() || existing.notes,
        updatedAt: new Date(),
      })
      .where(eq(logisticsCodTransactions.id, existing.id))
      .returning();

    return updated!;
  }

  async listNdrRecords(sellerId?: string) {
    const base = db
      .select({
        ndr: logisticsNdrRecords,
        orderNumber: marketplaceOrders.orderNumber,
        awbNumber: logisticsShipments.awbNumber,
      })
      .from(logisticsNdrRecords)
      .innerJoin(marketplaceOrders, eq(logisticsNdrRecords.orderId, marketplaceOrders.id))
      .innerJoin(logisticsShipments, eq(logisticsNdrRecords.shipmentId, logisticsShipments.id));

    const rows = sellerId
      ? await base
          .where(eq(logisticsNdrRecords.sellerId, sellerId))
          .orderBy(desc(logisticsNdrRecords.reportedAt))
      : await base.orderBy(desc(logisticsNdrRecords.reportedAt));

    return rows.map((r) => ({
      ...r.ndr,
      orderNumber: r.orderNumber,
      awbNumber: r.awbNumber,
    }));
  }

  async resolveNdrCase(params: {
    ndrId: string;
    sellerId?: string;
    action: 'REATTEMPT_REQUESTED' | 'RESOLVED' | 'ESCALATED' | 'RTO_CONVERTED';
    notes?: string;
  }) {
    const conditions = [eq(logisticsNdrRecords.id, params.ndrId)];
    if (params.sellerId) conditions.push(eq(logisticsNdrRecords.sellerId, params.sellerId));

    const [existing] = await db
      .select()
      .from(logisticsNdrRecords)
      .where(and(...conditions))
      .limit(1);
    if (!existing) throw AppError.notFound('NDR record not found.');

    const [updated] = await db
      .update(logisticsNdrRecords)
      .set({
        status: params.action,
        resolutionAction: params.action,
        resolutionNotes: params.notes?.trim() || null,
        resolvedAt: new Date(),
      })
      .where(eq(logisticsNdrRecords.id, existing.id))
      .returning();

    return updated!;
  }

  async listRtoRecords(sellerId?: string) {
    const base = db
      .select({
        rto: logisticsRtoRecords,
        orderNumber: marketplaceOrders.orderNumber,
        awbNumber: logisticsShipments.awbNumber,
      })
      .from(logisticsRtoRecords)
      .innerJoin(marketplaceOrders, eq(logisticsRtoRecords.orderId, marketplaceOrders.id))
      .innerJoin(logisticsShipments, eq(logisticsRtoRecords.shipmentId, logisticsShipments.id));

    const rows = sellerId
      ? await base
          .where(eq(logisticsRtoRecords.sellerId, sellerId))
          .orderBy(desc(logisticsRtoRecords.initiatedAt))
      : await base.orderBy(desc(logisticsRtoRecords.initiatedAt));

    return rows.map((r) => ({
      ...r.rto,
      orderNumber: r.orderNumber,
      awbNumber: r.awbNumber,
    }));
  }

  /**
   * Restock inventory ONLY after returned package is physically received and inspected.
   */
  async inspectAndRestockRto(params: {
    rtoId: string;
    sellerId?: string;
    restockInventory: boolean;
    reverseShippingMinor?: number;
  }) {
    const conditions = [eq(logisticsRtoRecords.id, params.rtoId)];
    if (params.sellerId) conditions.push(eq(logisticsRtoRecords.sellerId, params.sellerId));

    const [rto] = await db
      .select()
      .from(logisticsRtoRecords)
      .where(and(...conditions))
      .limit(1);
    if (!rto) throw AppError.notFound('RTO record not found.');
    if (rto.inventoryRestocked) {
      return rto;
    }

    const updated = await db.transaction(async (tx) => {
      if (params.restockInventory) {
        const items = await tx
          .select()
          .from(marketplaceOrderItems)
          .where(eq(marketplaceOrderItems.orderId, rto.orderId));

        for (const item of items) {
          await tx
            .update(marketplaceProductVariants)
            .set({
              stockQty: sql`${marketplaceProductVariants.stockQty} + ${item.qty}`,
              updatedAt: new Date(),
            })
            .where(eq(marketplaceProductVariants.id, item.variantId));
        }
      }

      const [row] = await tx
        .update(logisticsRtoRecords)
        .set({
          rtoStatus: params.restockInventory ? 'INSPECTED_RESTOCKED' : 'INSPECTED_DAMAGED',
          inventoryRestocked: params.restockInventory,
          reverseShippingMinor: params.reverseShippingMinor ?? rto.reverseShippingMinor,
          inspectedAt: new Date(),
        })
        .where(eq(logisticsRtoRecords.id, rto.id))
        .returning();

      if (params.reverseShippingMinor !== undefined) {
        await tx
          .update(logisticsShipments)
          .set({ rtoChargeMinor: params.reverseShippingMinor, updatedAt: new Date() })
          .where(eq(logisticsShipments.id, rto.shipmentId));
      }

      return row!;
    });

    return updated;
  }

  async createReverseReturnShipment(returnRequestId: string) {
    const [ret] = await db
      .select()
      .from(marketplaceReturns)
      .where(eq(marketplaceReturns.id, returnRequestId))
      .limit(1);
    if (!ret) throw AppError.notFound('Return request not found.');

    const [order] = await db
      .select()
      .from(marketplaceOrders)
      .where(eq(marketplaceOrders.id, ret.orderId))
      .limit(1);
    if (!order) throw AppError.notFound('Order not found for return.');

    const [forwardShp] = await db
      .select()
      .from(logisticsShipments)
      .where(eq(logisticsShipments.orderId, order.id))
      .limit(1);

    const items = await db
      .select()
      .from(marketplaceOrderItems)
      .where(eq(marketplaceOrderItems.orderId, order.id));

    const addr = (order.shippingAddressJson || {}) as Record<string, unknown>;
    const provider = getLogisticsProvider(forwardShp?.providerKey || 'SHIPROCKET');
    const remote = await provider.createReturn({
      returnOrderNumber: `RET-${order.orderNumber}`,
      orderNumber: order.orderNumber,
      pickupCustomerName: order.buyerName,
      pickupCustomerPhone: order.buyerPhone,
      pickupAddressLine1: String(addr.line1 || 'Customer Address'),
      pickupCity: String(addr.city || 'Kolkata'),
      pickupState: String(addr.state || 'West Bengal'),
      pickupPincode: String(addr.pincode || '700001'),
      returnWarehouseCode: 'Primary',
      returnWarehouseCity: 'Kolkata',
      returnWarehouseState: 'West Bengal',
      returnWarehousePincode: '700001',
      weightGrams: forwardShp?.actualWeightGrams ?? 500,
      lengthCm: forwardShp?.lengthCm ?? 15,
      breadthCm: forwardShp?.breadthCm ?? 12,
      heightCm: forwardShp?.heightCm ?? 10,
      items: items.map((i) => ({
        name: i.titleSnapshot,
        sku: i.skuSnapshot,
        units: i.qty,
        sellingPriceMinor: i.unitPriceMinor,
      })),
    });

    const [saved] = await db
      .insert(logisticsReturnShipments)
      .values({
        returnRequestId: ret.id,
        forwardShipmentId: forwardShp?.id ?? null,
        orderId: order.id,
        sellerId: order.sellerId,
        providerKey: remote.providerKey,
        providerReturnOrderId: remote.providerReturnOrderId,
        reverseAwbNumber: remote.reverseAwbNumber ?? null,
        status: remote.status,
        isMock: remote.isMock,
      })
      .onConflictDoUpdate({
        target: logisticsReturnShipments.returnRequestId,
        set: {
          reverseAwbNumber: remote.reverseAwbNumber ?? null,
          status: remote.status,
          updatedAt: new Date(),
        },
      })
      .returning();

    return saved!;
  }

  async listShippingPolicies() {
    return db.select().from(shippingPolicies).orderBy(desc(shippingPolicies.updatedAt));
  }

  async upsertShippingPolicy(input: {
    policyKey: string;
    name: string;
    model: ShippingPolicyModel;
    flatRateMinor: number;
    freeShippingThresholdMinor: number;
    maxPlatformSubsidyMinor: number;
    sellerShareBps: number;
    codFeeMinor: number;
    selectionStrategy: CourierSelectionStrategy;
  }) {
    const [saved] = await db
      .insert(shippingPolicies)
      .values({
        policyKey: input.policyKey.trim(),
        name: input.name.trim(),
        model: input.model,
        flatRateMinor: Math.max(0, Math.round(input.flatRateMinor)),
        freeShippingThresholdMinor: Math.max(0, Math.round(input.freeShippingThresholdMinor)),
        maxPlatformSubsidyMinor: Math.max(0, Math.round(input.maxPlatformSubsidyMinor)),
        sellerShareBps: Math.max(0, Math.min(10000, Math.round(input.sellerShareBps))),
        codFeeMinor: Math.max(0, Math.round(input.codFeeMinor)),
        selectionStrategy: input.selectionStrategy,
        isActive: true,
      })
      .onConflictDoUpdate({
        target: shippingPolicies.policyKey,
        set: {
          name: input.name.trim(),
          model: input.model,
          flatRateMinor: Math.max(0, Math.round(input.flatRateMinor)),
          freeShippingThresholdMinor: Math.max(0, Math.round(input.freeShippingThresholdMinor)),
          maxPlatformSubsidyMinor: Math.max(0, Math.round(input.maxPlatformSubsidyMinor)),
          sellerShareBps: Math.max(0, Math.min(10000, Math.round(input.sellerShareBps))),
          codFeeMinor: Math.max(0, Math.round(input.codFeeMinor)),
          selectionStrategy: input.selectionStrategy,
          updatedAt: new Date(),
        },
      })
      .returning();

    return saved!;
  }
}

export const logisticsCodAndReturnsService = new LogisticsCodAndReturnsService();
