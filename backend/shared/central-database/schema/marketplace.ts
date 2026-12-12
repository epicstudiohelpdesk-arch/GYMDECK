/**
 * GymDeck Central — Marketplace Governance, Company Receiving Accounts, Feature Flags & Sponsored Ad Rate Cards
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
import { centralAdCampaigns } from './promotions';

export const centralCompanyBankAccounts = pgTable('central_company_bank_accounts', {
  id: uuid('id').primaryKey().defaultRandom(),
  label: varchar('label', { length: 100 }).notNull(),
  beneficiaryName: varchar('beneficiary_name', { length: 255 }).notNull(),
  upiVpa: varchar('upi_vpa', { length: 255 }).notNull(),
  bankName: varchar('bank_name', { length: 128 }),
  accountNumberEnc: text('account_number_enc'),
  accountNumberLast4: varchar('account_number_last4', { length: 4 }),
  ifscCode: varchar('ifsc_code', { length: 16 }),
  qrPayloadTemplate: text('qr_payload_template'),
  isPrimary: boolean('is_primary').notNull().default(false),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const marketplaceFeatureFlags = pgTable('marketplace_feature_flags', {
  flagKey: varchar('flag_key', { length: 80 }).primaryKey(),
  phaseP1Enabled: boolean('phase_p1_enabled').notNull().default(true),
  phaseP2Enabled: boolean('phase_p2_enabled').notNull().default(true),
  phaseP3Enabled: boolean('phase_p3_enabled').notNull().default(false),
  allowExternalSuppliers: boolean('allow_external_suppliers').notNull().default(false),
  allowSponsoredAds: boolean('allow_sponsored_ads').notNull().default(false),
  allowPlatformCourier: boolean('allow_platform_courier').notNull().default(false),
  perGymOverridesJson: jsonb('per_gym_overrides_json')
    .$type<Record<string, Partial<{
      phaseP1Enabled: boolean;
      phaseP2Enabled: boolean;
      phaseP3Enabled: boolean;
      allowExternalSuppliers: boolean;
      allowSponsoredAds: boolean;
      allowPlatformCourier: boolean;
    }>>>()
    .default({})
    .notNull(),
  updatedByAdminId: uuid('updated_by_admin_id'),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const marketplaceCommissionRules = pgTable('marketplace_commission_rules', {
  id: uuid('id').primaryKey().defaultRandom(),
  ruleName: varchar('rule_name', { length: 100 }).notNull(),
  defaultCommissionBps: integer('default_commission_bps').notNull().default(1000),
  holdDays: integer('hold_days').notNull().default(7),
  gstTcsBps: integer('gst_tcs_bps').notNull().default(100),
  enforceTcs: boolean('enforce_tcs').notNull().default(false),
  categoryOverridesJson: jsonb('category_overrides_json')
    .$type<Record<string, number>>()
    .default({})
    .notNull(),
  isActive: boolean('is_active').notNull().default(true),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const marketplaceAdRateCards = pgTable(
  'marketplace_ad_rate_cards',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    billingModel: varchar('billing_model', { length: 24 }).notNull(), // FLAT_SLOT | CPC
    scope: varchar('scope', { length: 24 }).notNull(), // OWN_GYM | CITY | ALL_GYMS
    slotDuration: varchar('slot_duration', { length: 24 }).notNull(), // DAILY | WEEKLY | PER_CLICK
    unitPriceMinor: bigint('unit_price_minor', { mode: 'number' }).notNull(),
    minBudgetMinor: bigint('min_budget_minor', { mode: 'number' }).notNull().default(0),
    isActive: boolean('is_active').notNull().default(true),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    comboUid: uniqueIndex('uidx_mp_ad_rate_combo').on(
      table.billingModel,
      table.scope,
      table.slotDuration
    ),
  })
);

export const marketplaceSponsoredCampaigns = pgTable(
  'marketplace_sponsored_campaigns',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    centralCampaignId: uuid('central_campaign_id').references(() => centralAdCampaigns.id, {
      onDelete: 'set null',
    }),
    sellerId: uuid('seller_id').notNull(),
    productId: uuid('product_id').notNull(),
    targetGymIdsJson: jsonb('target_gym_ids_json').$type<string[]>().default([]).notNull(),
    targetCitiesJson: jsonb('target_cities_json').$type<string[]>().default([]).notNull(),
    billingModel: varchar('billing_model', { length: 24 }).notNull(), // FLAT_SLOT | CPC
    slotDuration: varchar('slot_duration', { length: 24 }), // DAILY | WEEKLY
    unitRateMinor: bigint('unit_rate_minor', { mode: 'number' }).notNull(),
    budgetMinor: bigint('budget_minor', { mode: 'number' }).notNull(),
    spentMinor: bigint('spent_minor', { mode: 'number' }).notNull().default(0),
    impressionsCount: integer('impressions_count').notNull().default(0),
    clicksCount: integer('clicks_count').notNull().default(0),
    conversionsCount: integer('conversions_count').notNull().default(0),
    status: varchar('status', { length: 32 }).notNull().default('PENDING_APPROVAL'),
    startsAt: timestamp('starts_at', { withTimezone: true }),
    endsAt: timestamp('ends_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    sellerIdx: index('idx_mp_sponsored_seller').on(table.sellerId, table.status),
    statusIdx: index('idx_mp_sponsored_status').on(table.status),
  })
);
