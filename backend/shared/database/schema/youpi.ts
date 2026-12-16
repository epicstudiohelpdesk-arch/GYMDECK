/**
 * GymDeck YouPI-PG Integration — Drizzle ORM Schema
 */

import {
  pgTable,
  uuid,
  varchar,
  text,
  boolean,
  bigint,
  timestamp,
  jsonb,
  index,
  uniqueIndex,
} from 'drizzle-orm/pg-core';
import { gyms } from './gyms';

export const youpiPaymentSessions = pgTable(
  'youpi_payment_sessions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    gymId: uuid('gym_id')
      .notNull()
      .references(() => gyms.id, { onDelete: 'cascade' }),
    targetType: varchar('target_type', { length: 32 }).notNull(), // INVOICE | MARKETPLACE_PAYMENT
    targetId: uuid('target_id').notNull(),
    orderId: varchar('order_id', { length: 120 }).notNull(),
    youpiPaymentId: varchar('youpi_payment_id', { length: 120 }).notNull().unique(),
    idempotencyKey: varchar('idempotency_key', { length: 160 }).notNull().unique(),
    amountMinor: bigint('amount_minor', { mode: 'number' }).notNull(),
    currency: varchar('currency', { length: 8 }).notNull().default('INR'),
    method: varchar('method', { length: 32 }).notNull().default('UPI'), // UPI | MANUAL_UPI | COD | CASH_COUNTER | CARD_COUNTER
    status: varchar('status', { length: 32 }).notNull().default('INITIATED'), // INITIATED | ACTIVE | OBSERVED_SUCCESS | RECONCILED | MANUAL_REVIEW | SUCCESS | FAILED | EXPIRED | CANCELLED
    settlementState: varchar('settlement_state', { length: 40 })
      .notNull()
      .default('NOT_RECONCILED'),
    checkoutUrl: text('checkout_url').notNull(),
    utr: varchar('utr', { length: 64 }),
    isMock: boolean('is_mock').notNull().default(true),
    metaJson: jsonb('meta_json').$type<Record<string, unknown>>().default({}).notNull(),
    completedAt: timestamp('completed_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    targetIdx: index('idx_youpi_sessions_target').on(table.targetType, table.targetId),
    gymIdx: index('idx_youpi_sessions_gym').on(table.gymId, table.createdAt),
    orderIdx: index('idx_youpi_sessions_order').on(table.orderId),
  })
);

export const youpiWebhookEvents = pgTable(
  'youpi_webhook_events',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    eventKey: varchar('event_key', { length: 160 }).notNull(),
    youpiPaymentId: varchar('youpi_payment_id', { length: 120 }),
    eventName: varchar('event_name', { length: 48 }).notNull(),
    settlementState: varchar('settlement_state', { length: 40 }),
    signatureValid: boolean('signature_valid').notNull().default(false),
    processingStatus: varchar('processing_status', { length: 24 }).notNull().default('RECEIVED'), // RECEIVED | PROCESSED | DUPLICATE | FAILED
    errorMessage: text('error_message'),
    payloadJson: jsonb('payload_json').$type<Record<string, unknown>>().notNull(),
    receivedAt: timestamp('received_at', { withTimezone: true }).defaultNow().notNull(),
    processedAt: timestamp('processed_at', { withTimezone: true }),
  },
  (table) => ({
    eventKeyUid: uniqueIndex('idx_youpi_webhook_event_key').on(table.eventKey),
    paymentIdx: index('idx_youpi_webhook_payment').on(table.youpiPaymentId),
  })
);
