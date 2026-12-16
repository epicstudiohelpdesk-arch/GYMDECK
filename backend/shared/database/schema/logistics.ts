/**
 * GymDeck Logistics Gateway (GLG) — Drizzle ORM Schema
 *
 * Centralized, provider-independent multi-vendor logistics, shipment lifecycle,
 * pickup-location registry, rate quotes, webhooks, COD reconciliation, NDR/RTO,
 * shipping policies, and durable idempotent operation records.
 */

import {
  pgTable,
  uuid,
  varchar,
  text,
  boolean,
  integer,
  bigint,
  timestamp,
  jsonb,
  index,
  uniqueIndex,
} from 'drizzle-orm/pg-core';
import { gyms } from './gyms';
import {
  marketplaceOrders,
  marketplaceOrderItems,
  marketplaceReturns,
  marketplaceSellers,
} from './marketplace';

export const logisticsProviders = pgTable('logistics_providers', {
  id: uuid('id').primaryKey().defaultRandom(),
  providerKey: varchar('provider_key', { length: 40 }).notNull().unique(),
  displayName: varchar('display_name', { length: 120 }).notNull(),
  mode: varchar('mode', { length: 24 }).notNull().default('SANDBOX'), // SANDBOX | LIVE | MOCK
  isActive: boolean('is_active').notNull().default(true),
  supportsServiceability: boolean('supports_serviceability').notNull().default(true),
  supportsRates: boolean('supports_rates').notNull().default(true),
  supportsCod: boolean('supports_cod').notNull().default(true),
  supportsReversePickup: boolean('supports_reverse_pickup').notNull().default(true),
  volumetricDivisor: integer('volumetric_divisor').notNull().default(5000),
  configJson: jsonb('config_json').$type<Record<string, unknown>>().default({}).notNull(),
  lastHealthCheckAt: timestamp('last_health_check_at', { withTimezone: true }),
  lastHealthStatus: varchar('last_health_status', { length: 32 }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const logisticsProviderAccounts = pgTable(
  'logistics_provider_accounts',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    providerKey: varchar('provider_key', { length: 40 }).notNull(),
    ownershipType: varchar('ownership_type', { length: 32 }).notNull().default('PLATFORM'), // PLATFORM | SELLER
    sellerId: uuid('seller_id').references(() => marketplaceSellers.id, { onDelete: 'cascade' }),
    accountLabel: varchar('account_label', { length: 150 }).notNull(),
    apiEmailEnc: text('api_email_enc'),
    apiPasswordEnc: text('api_password_enc'),
    webhookSecretHash: varchar('webhook_secret_hash', { length: 128 }),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    providerSellerIdx: index('idx_glg_accounts_provider_seller').on(
      table.providerKey,
      table.sellerId
    ),
  })
);

export const sellerPickupLocations = pgTable(
  'seller_pickup_locations',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    sellerId: uuid('seller_id')
      .notNull()
      .references(() => marketplaceSellers.id, { onDelete: 'cascade' }),
    gymId: uuid('gym_id').references(() => gyms.id, { onDelete: 'set null' }),
    providerKey: varchar('provider_key', { length: 40 }).notNull().default('SHIPROCKET'),
    providerLocationCode: varchar('provider_location_code', { length: 120 }).notNull(),
    providerLocationId: varchar('provider_location_id', { length: 120 }),
    locationType: varchar('location_type', { length: 24 }).notNull().default('PICKUP'), // PICKUP | RETURN | BOTH
    contactName: varchar('contact_name', { length: 150 }).notNull(),
    contactPhone: varchar('contact_phone', { length: 32 }).notNull(),
    contactEmail: varchar('contact_email', { length: 255 }),
    addressLine1: text('address_line1').notNull(),
    addressLine2: text('address_line2'),
    city: varchar('city', { length: 100 }).notNull(),
    state: varchar('state', { length: 100 }).notNull(),
    country: varchar('country', { length: 80 }).notNull().default('India'),
    pincode: varchar('pincode', { length: 12 }).notNull(),
    verificationStatus: varchar('verification_status', { length: 32 }).notNull().default('PENDING'), // PENDING | VERIFIED | REJECTED
    isPrimary: boolean('is_primary').notNull().default(false),
    isActive: boolean('is_active').notNull().default(true),
    metaJson: jsonb('meta_json').$type<Record<string, unknown>>().default({}).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    sellerCodeUid: uniqueIndex('idx_glg_pickup_seller_code').on(
      table.sellerId,
      table.providerKey,
      table.providerLocationCode
    ),
    pincodeIdx: index('idx_glg_pickup_pincode').on(table.pincode),
  })
);

export const shippingPolicies = pgTable('shipping_policies', {
  id: uuid('id').primaryKey().defaultRandom(),
  policyKey: varchar('policy_key', { length: 64 }).notNull().unique(),
  name: varchar('name', { length: 150 }).notNull(),
  gymId: uuid('gym_id').references(() => gyms.id, { onDelete: 'cascade' }),
  model: varchar('model', { length: 32 }).notNull().default('CONDITIONAL_FREE'), // CUSTOMER_PAID | SELLER_PAID | PLATFORM_FREE | CONDITIONAL_FREE | FLAT_RATE | SUBSIDIZED
  flatRateMinor: bigint('flat_rate_minor', { mode: 'number' }).notNull().default(0),
  freeShippingThresholdMinor: bigint('free_shipping_threshold_minor', { mode: 'number' })
    .notNull()
    .default(149900),
  maxPlatformSubsidyMinor: bigint('max_platform_subsidy_minor', { mode: 'number' })
    .notNull()
    .default(0),
  sellerShareBps: integer('seller_share_bps').notNull().default(0), // 0..10000
  codFeeMinor: bigint('cod_fee_minor', { mode: 'number' }).notNull().default(0),
  selectionStrategy: varchar('selection_strategy', { length: 32 }).notNull().default('BALANCED'), // LOWEST_COST | FASTEST | BALANCED | MANUAL
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const shippingRateQuotes = pgTable(
  'shipping_rate_quotes',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    providerKey: varchar('provider_key', { length: 40 }).notNull(),
    pickupPincode: varchar('pickup_pincode', { length: 12 }).notNull(),
    deliveryPincode: varchar('delivery_pincode', { length: 12 }).notNull(),
    actualWeightGrams: integer('actual_weight_grams').notNull(),
    volumetricWeightGrams: integer('volumetric_weight_grams').notNull().default(0),
    chargeableWeightGrams: integer('chargeable_weight_grams').notNull(),
    isCod: boolean('is_cod').notNull().default(false),
    declaredValueMinor: bigint('declared_value_minor', { mode: 'number' }).notNull().default(0),
    recommendedCourierId: varchar('recommended_courier_id', { length: 64 }),
    recommendedCourierName: varchar('recommended_courier_name', { length: 150 }),
    quotedRateMinor: bigint('quoted_rate_minor', { mode: 'number' }).notNull().default(0),
    optionsJson: jsonb('options_json').$type<Array<Record<string, unknown>>>().default([]).notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    routeIdx: index('idx_glg_quotes_route').on(table.pickupPincode, table.deliveryPincode),
  })
);

export const logisticsShipments = pgTable(
  'logistics_shipments',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    shipmentNumber: varchar('shipment_number', { length: 48 }).notNull().unique(),
    checkoutGroupId: uuid('checkout_group_id').notNull(),
    orderId: uuid('order_id')
      .notNull()
      .references(() => marketplaceOrders.id, { onDelete: 'cascade' }),
    sellerId: uuid('seller_id')
      .notNull()
      .references(() => marketplaceSellers.id, { onDelete: 'restrict' }),
    gymId: uuid('gym_id')
      .notNull()
      .references(() => gyms.id, { onDelete: 'cascade' }),
    pickupLocationId: uuid('pickup_location_id').references(() => sellerPickupLocations.id, {
      onDelete: 'set null',
    }),
    providerKey: varchar('provider_key', { length: 40 }).notNull().default('SHIPROCKET'),
    isMockShipment: boolean('is_mock_shipment').notNull().default(true),
    providerOrderId: varchar('provider_order_id', { length: 120 }),
    providerShipmentId: varchar('provider_shipment_id', { length: 120 }),
    awbNumber: varchar('awb_number', { length: 120 }),
    courierCompanyId: varchar('courier_company_id', { length: 64 }),
    courierName: varchar('courier_name', { length: 150 }),
    trackingUrl: text('tracking_url'),
    labelUrl: text('label_url'),
    manifestUrl: text('manifest_url'),
    invoiceUrl: text('invoice_url'),
    normalizedStatus: varchar('normalized_status', { length: 40 })
      .notNull()
      .default('SHIPMENT_CREATED'),
    rawProviderStatus: varchar('raw_provider_status', { length: 120 }),
    rawProviderStatusCode: varchar('raw_provider_status_code', { length: 40 }),
    paymentMode: varchar('payment_mode', { length: 16 }).notNull().default('PREPAID'), // PREPAID | COD
    codAmountMinor: bigint('cod_amount_minor', { mode: 'number' }).notNull().default(0),
    actualWeightGrams: integer('actual_weight_grams').notNull().default(500),
    lengthCm: integer('length_cm').notNull().default(15),
    breadthCm: integer('breadth_cm').notNull().default(12),
    heightCm: integer('height_cm').notNull().default(10),
    volumetricWeightGrams: integer('volumetric_weight_grams').notNull().default(360),
    actualCourierCostMinor: bigint('actual_courier_cost_minor', { mode: 'number' })
      .notNull()
      .default(0),
    customerShippingChargeMinor: bigint('customer_shipping_charge_minor', { mode: 'number' })
      .notNull()
      .default(0),
    sellerShippingShareMinor: bigint('seller_shipping_share_minor', { mode: 'number' })
      .notNull()
      .default(0),
    platformSubsidyMinor: bigint('platform_subsidy_minor', { mode: 'number' })
      .notNull()
      .default(0),
    codFeeMinor: bigint('cod_fee_minor', { mode: 'number' }).notNull().default(0),
    reverseShippingMinor: bigint('reverse_shipping_minor', { mode: 'number' })
      .notNull()
      .default(0),
    rtoChargeMinor: bigint('rto_charge_minor', { mode: 'number' }).notNull().default(0),
    estimatedDeliveryAt: timestamp('estimated_delivery_at', { withTimezone: true }),
    pickupScheduledAt: timestamp('pickup_scheduled_at', { withTimezone: true }),
    pickedUpAt: timestamp('picked_up_at', { withTimezone: true }),
    deliveredAt: timestamp('delivered_at', { withTimezone: true }),
    lastTrackedAt: timestamp('last_tracked_at', { withTimezone: true }),
    lastWebhookAt: timestamp('last_webhook_at', { withTimezone: true }),
    metaJson: jsonb('meta_json').$type<Record<string, unknown>>().default({}).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    orderIdx: index('idx_glg_shipments_order').on(table.orderId),
    checkoutGroupIdx: index('idx_glg_shipments_checkout_group').on(table.checkoutGroupId),
    sellerStatusIdx: index('idx_glg_shipments_seller_status').on(
      table.sellerId,
      table.normalizedStatus
    ),
    awbIdx: index('idx_glg_shipments_awb').on(table.awbNumber),
    providerSidIdx: index('idx_glg_shipments_provider_sid').on(table.providerShipmentId),
  })
);

export const logisticsShipmentItems = pgTable(
  'logistics_shipment_items',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    shipmentId: uuid('shipment_id')
      .notNull()
      .references(() => logisticsShipments.id, { onDelete: 'cascade' }),
    orderItemId: uuid('order_item_id')
      .notNull()
      .references(() => marketplaceOrderItems.id, { onDelete: 'cascade' }),
    sku: varchar('sku', { length: 80 }).notNull(),
    title: varchar('title', { length: 255 }).notNull(),
    qty: integer('qty').notNull(),
    unitPriceMinor: bigint('unit_price_minor', { mode: 'number' }).notNull(),
  },
  (table) => ({
    shipmentIdx: index('idx_glg_shipment_items_shipment').on(table.shipmentId),
  })
);

export const logisticsShipmentEvents = pgTable(
  'logistics_shipment_events',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    shipmentId: uuid('shipment_id')
      .notNull()
      .references(() => logisticsShipments.id, { onDelete: 'cascade' }),
    eventFingerprint: varchar('event_fingerprint', { length: 128 }).notNull(),
    normalizedStatus: varchar('normalized_status', { length: 40 }).notNull(),
    rawProviderStatus: varchar('raw_provider_status', { length: 120 }),
    rawProviderStatusCode: varchar('raw_provider_status_code', { length: 40 }),
    source: varchar('source', { length: 32 }).notNull(), // SYSTEM | WEBHOOK | POLLING | ADMIN
    location: varchar('location', { length: 200 }),
    activity: text('activity'),
    occurredAt: timestamp('occurred_at', { withTimezone: true }).notNull(),
    rawPayloadJson: jsonb('raw_payload_json').$type<Record<string, unknown>>().default({}).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    shipmentFpUid: uniqueIndex('idx_glg_events_fingerprint').on(
      table.shipmentId,
      table.eventFingerprint
    ),
    shipmentTimeIdx: index('idx_glg_events_shipment_time').on(table.shipmentId, table.occurredAt),
  })
);

export const logisticsWebhookEvents = pgTable(
  'logistics_webhook_events',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    providerKey: varchar('provider_key', { length: 40 }).notNull(),
    eventKey: varchar('event_key', { length: 160 }).notNull(),
    awbNumber: varchar('awb_number', { length: 120 }),
    providerShipmentId: varchar('provider_shipment_id', { length: 120 }),
    processingStatus: varchar('processing_status', { length: 24 }).notNull().default('RECEIVED'), // RECEIVED | PROCESSED | DUPLICATE | FAILED | DEAD_LETTER
    retryCount: integer('retry_count').notNull().default(0),
    errorMessage: text('error_message'),
    payloadJson: jsonb('payload_json').$type<Record<string, unknown>>().notNull(),
    receivedAt: timestamp('received_at', { withTimezone: true }).defaultNow().notNull(),
    processedAt: timestamp('processed_at', { withTimezone: true }),
  },
  (table) => ({
    providerKeyUid: uniqueIndex('idx_glg_webhook_provider_event').on(
      table.providerKey,
      table.eventKey
    ),
    statusIdx: index('idx_glg_webhook_status').on(table.processingStatus),
  })
);

export const logisticsCodTransactions = pgTable(
  'logistics_cod_transactions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    shipmentId: uuid('shipment_id')
      .notNull()
      .unique()
      .references(() => logisticsShipments.id, { onDelete: 'cascade' }),
    orderId: uuid('order_id')
      .notNull()
      .references(() => marketplaceOrders.id, { onDelete: 'cascade' }),
    sellerId: uuid('seller_id')
      .notNull()
      .references(() => marketplaceSellers.id, { onDelete: 'restrict' }),
    expectedCodMinor: bigint('expected_cod_minor', { mode: 'number' }).notNull(),
    collectedMinor: bigint('collected_minor', { mode: 'number' }).notNull().default(0),
    remittedMinor: bigint('remitted_minor', { mode: 'number' }).notNull().default(0),
    providerFeeMinor: bigint('provider_fee_minor', { mode: 'number' }).notNull().default(0),
    varianceMinor: bigint('variance_minor', { mode: 'number' }).notNull().default(0),
    codStatus: varchar('cod_status', { length: 32 }).notNull().default('COD_PENDING'), // COD_PENDING | COD_COLLECTED | COD_REMITTANCE_PENDING | COD_REMITTED | COD_RECONCILED | COD_DISPUTED
    remittanceRef: varchar('remittance_ref', { length: 120 }),
    collectedAt: timestamp('collected_at', { withTimezone: true }),
    remittedAt: timestamp('remitted_at', { withTimezone: true }),
    reconciledAt: timestamp('reconciled_at', { withTimezone: true }),
    notes: text('notes'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    sellerStatusIdx: index('idx_glg_cod_seller_status').on(table.sellerId, table.codStatus),
  })
);

export const logisticsNdrRecords = pgTable(
  'logistics_ndr_records',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    shipmentId: uuid('shipment_id')
      .notNull()
      .references(() => logisticsShipments.id, { onDelete: 'cascade' }),
    orderId: uuid('order_id')
      .notNull()
      .references(() => marketplaceOrders.id, { onDelete: 'cascade' }),
    sellerId: uuid('seller_id')
      .notNull()
      .references(() => marketplaceSellers.id, { onDelete: 'restrict' }),
    attemptNumber: integer('attempt_number').notNull().default(1),
    ndrReason: text('ndr_reason').notNull(),
    providerNdrCode: varchar('provider_ndr_code', { length: 64 }),
    status: varchar('status', { length: 32 }).notNull().default('NDR_PENDING'), // NDR_PENDING | REATTEMPT_REQUESTED | RESOLVED | ESCALATED | RTO_CONVERTED
    resolutionAction: varchar('resolution_action', { length: 64 }),
    resolutionNotes: text('resolution_notes'),
    reportedAt: timestamp('reported_at', { withTimezone: true }).defaultNow().notNull(),
    resolvedAt: timestamp('resolved_at', { withTimezone: true }),
  },
  (table) => ({
    shipmentIdx: index('idx_glg_ndr_shipment').on(table.shipmentId),
  })
);

export const logisticsRtoRecords = pgTable(
  'logistics_rto_records',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    shipmentId: uuid('shipment_id')
      .notNull()
      .unique()
      .references(() => logisticsShipments.id, { onDelete: 'cascade' }),
    orderId: uuid('order_id')
      .notNull()
      .references(() => marketplaceOrders.id, { onDelete: 'cascade' }),
    sellerId: uuid('seller_id')
      .notNull()
      .references(() => marketplaceSellers.id, { onDelete: 'restrict' }),
    rtoReason: text('rto_reason').notNull(),
    rtoStatus: varchar('rto_status', { length: 32 }).notNull().default('RTO_INITIATED'), // RTO_INITIATED | RTO_IN_TRANSIT | RTO_DELIVERED | INSPECTED_RESTOCKED | INSPECTED_DAMAGED
    rtoAwbNumber: varchar('rto_awb_number', { length: 120 }),
    reverseShippingMinor: bigint('reverse_shipping_minor', { mode: 'number' })
      .notNull()
      .default(0),
    inventoryRestocked: boolean('inventory_restocked').notNull().default(false),
    initiatedAt: timestamp('initiated_at', { withTimezone: true }).defaultNow().notNull(),
    deliveredAt: timestamp('delivered_at', { withTimezone: true }),
    inspectedAt: timestamp('inspected_at', { withTimezone: true }),
  },
  (table) => ({
    sellerIdx: index('idx_glg_rto_seller').on(table.sellerId, table.rtoStatus),
  })
);

export const logisticsReturnShipments = pgTable(
  'logistics_return_shipments',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    returnRequestId: uuid('return_request_id')
      .notNull()
      .unique()
      .references(() => marketplaceReturns.id, { onDelete: 'cascade' }),
    forwardShipmentId: uuid('forward_shipment_id').references(() => logisticsShipments.id, {
      onDelete: 'set null',
    }),
    orderId: uuid('order_id')
      .notNull()
      .references(() => marketplaceOrders.id, { onDelete: 'cascade' }),
    sellerId: uuid('seller_id')
      .notNull()
      .references(() => marketplaceSellers.id, { onDelete: 'restrict' }),
    providerKey: varchar('provider_key', { length: 40 }).notNull().default('SHIPROCKET'),
    providerReturnOrderId: varchar('provider_return_order_id', { length: 120 }),
    reverseAwbNumber: varchar('reverse_awb_number', { length: 120 }),
    status: varchar('status', { length: 32 }).notNull().default('RETURN_REQUESTED'), // RETURN_REQUESTED | RETURN_PICKUP_SCHEDULED | RETURN_IN_TRANSIT | RETURN_DELIVERED | INSPECTED
    reverseShippingMinor: bigint('reverse_shipping_minor', { mode: 'number' })
      .notNull()
      .default(0),
    isMock: boolean('is_mock').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  }
);

export const logisticsOperationRecords = pgTable(
  'logistics_operation_records',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    idempotencyKey: varchar('idempotency_key', { length: 160 }).notNull().unique(),
    operationType: varchar('operation_type', { length: 48 }).notNull(), // CREATE_SHIPMENT | ASSIGN_COURIER | SCHEDULE_PICKUP
    orderId: uuid('order_id').references(() => marketplaceOrders.id, { onDelete: 'cascade' }),
    shipmentId: uuid('shipment_id').references(() => logisticsShipments.id, { onDelete: 'cascade' }),
    providerKey: varchar('provider_key', { length: 40 }).notNull(),
    status: varchar('status', { length: 24 }).notNull().default('IN_PROGRESS'), // IN_PROGRESS | COMPLETED | NEEDS_RECONCILIATION | FAILED
    providerRef: varchar('provider_ref', { length: 120 }),
    responseJson: jsonb('response_json').$type<Record<string, unknown>>(),
    errorMessage: text('error_message'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  }
);

export const logisticsAuditLogs = pgTable(
  'logistics_audit_logs',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    actorType: varchar('actor_type', { length: 24 }).notNull(), // CENTRAL_ADMIN | SELLER | OWNER | SYSTEM | WEBHOOK
    actorId: varchar('actor_id', { length: 120 }).notNull(),
    action: varchar('action', { length: 100 }).notNull(),
    resourceType: varchar('resource_type', { length: 48 }).notNull(),
    resourceId: varchar('resource_id', { length: 120 }).notNull(),
    metadataJson: jsonb('metadata_json').$type<Record<string, unknown>>().default({}).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    resourceIdx: index('idx_glg_audit_resource').on(table.resourceType, table.resourceId),
  })
);
