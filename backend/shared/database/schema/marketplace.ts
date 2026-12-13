/**
 * GymDeck Cloud Backend - Seller Marketplace ("Shop") Operational Schema
 *
 * Covers P1 (gym owner -> own gym pickup/counter), P2 (Company UPI + UTR verification,
 * Shiprocket/Delhivery courier, 7-day return hold, 10% commission payouts),
 * and P3 foundations (external sellers, cross-gym visibility, sponsored ad wallets).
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
  date,
  jsonb,
  index,
  uniqueIndex,
} from 'drizzle-orm/pg-core';
import { gyms } from './gyms';
import { gymMembers } from './members';
import { users } from './auth';
import { invoices } from './payments';

export const marketplaceSellers = pgTable(
  'marketplace_sellers',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    sellerType: varchar('seller_type', { length: 32 }).notNull().default('GYM_OWNER'),
    gymId: uuid('gym_id').references(() => gyms.id, { onDelete: 'set null' }),
    ownerUserId: uuid('owner_user_id').references(() => users.id, { onDelete: 'set null' }),
    businessName: varchar('business_name', { length: 255 }).notNull(),
    displayName: varchar('display_name', { length: 150 }).notNull(),
    panEnc: text('pan_enc'),
    panLast4: varchar('pan_last4', { length: 4 }),
    gstin: varchar('gstin', { length: 15 }),
    fssaiNumber: varchar('fssai_number', { length: 20 }),
    payoutUpiVpaEnc: text('payout_upi_vpa_enc'),
    payoutUpiVpaMasked: varchar('payout_upi_vpa_masked', { length: 120 }),
    payoutBankAccountEnc: text('payout_bank_account_enc'),
    payoutBankAccountLast4: varchar('payout_bank_account_last4', { length: 4 }),
    payoutBankIfsc: varchar('payout_bank_ifsc', { length: 16 }),
    payoutBankBeneficiary: varchar('payout_bank_beneficiary', { length: 150 }),
    status: varchar('status', { length: 32 }).notNull().default('APPLIED'),
    verifiedBadge: boolean('verified_badge').notNull().default(false),
    commissionBpsOverride: integer('commission_bps_override'),
    rejectionReason: text('rejection_reason'),
    suspensionReason: text('suspension_reason'),
    approvedAt: timestamp('approved_at', { withTimezone: true }),
    approvedByAdminId: uuid('approved_by_admin_id'),
    city: varchar('city', { length: 100 }),
    state: varchar('state', { length: 100 }),
    pincode: varchar('pincode', { length: 10 }),
    businessType: varchar('business_type', { length: 80 }),
    ownerName: varchar('owner_name', { length: 150 }),
    businessEmail: varchar('business_email', { length: 255 }),
    registeredMobile: varchar('registered_mobile', { length: 32 }),
    categoriesJson: jsonb('categories_json').$type<string[]>().notNull().default([]),
    storeLogoUrl: text('store_logo_url'),
    storeBannerUrl: text('store_banner_url'),
    storeDescription: text('store_description'),
    storeContactNumber: varchar('store_contact_number', { length: 32 }),
    supportEmail: varchar('support_email', { length: 255 }),
    operatingHours: varchar('operating_hours', { length: 150 }),
    country: varchar('country', { length: 80 }).notNull().default('India'),
    addressLine: text('address_line'),
    landmark: varchar('landmark', { length: 255 }),
    fulfilmentPrefsJson: jsonb('fulfilment_prefs_json').$type<Record<string, unknown>>().notNull().default({}),
    signatureJson: jsonb('signature_json').$type<{
      mode: 'draw' | 'create';
      typedName?: string;
      paths?: string[];
      signedAt?: string;
    } | null>(),
    agreementsAcceptedAt: timestamp('agreements_accepted_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    gymIdx: index('idx_mp_sellers_gym').on(table.gymId),
    statusIdx: index('idx_mp_sellers_status').on(table.status),
  })
);

export const marketplaceSellerAccounts = pgTable(
  'marketplace_seller_accounts',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    sellerId: uuid('seller_id')
      .notNull()
      .references(() => marketplaceSellers.id, { onDelete: 'cascade' }),
    email: varchar('email', { length: 255 }).notNull().unique(),
    phone: varchar('phone', { length: 32 }),
    passwordHash: text('password_hash').notNull(),
    status: varchar('status', { length: 32 }).notNull().default('ACTIVE'),
    lastLoginAt: timestamp('last_login_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    sellerIdx: index('idx_mp_seller_accounts_seller').on(table.sellerId),
  })
);

export const marketplaceSellerKyc = pgTable(
  'marketplace_seller_kyc',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    sellerId: uuid('seller_id')
      .notNull()
      .references(() => marketplaceSellers.id, { onDelete: 'cascade' }),
    docType: varchar('doc_type', { length: 40 }).notNull(),
    fileUrl: text('file_url').notNull(),
    fileHashSha256: varchar('file_hash_sha256', { length: 64 }),
    mimeType: varchar('mime_type', { length: 80 }),
    verifiedStatus: varchar('verified_status', { length: 24 }).notNull().default('PENDING'),
    reviewNotes: text('review_notes'),
    reviewedByAdminId: uuid('reviewed_by_admin_id'),
    reviewedAt: timestamp('reviewed_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    sellerIdx: index('idx_mp_seller_kyc_seller').on(table.sellerId),
  })
);

export const marketplaceProducts = pgTable(
  'marketplace_products',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    sellerId: uuid('seller_id')
      .notNull()
      .references(() => marketplaceSellers.id, { onDelete: 'cascade' }),
    gymId: uuid('gym_id').references(() => gyms.id, { onDelete: 'set null' }),
    title: varchar('title', { length: 255 }).notNull(),
    slug: varchar('slug', { length: 255 }).notNull(),
    brand: varchar('brand', { length: 120 }).notNull(),
    category: varchar('category', { length: 64 }).notNull(),
    description: text('description').notNull(),
    ingredients: text('ingredients'),
    fssaiLicense: varchar('fssai_license', { length: 20 }),
    nutritionInfoJson: jsonb('nutrition_info_json').$type<Record<string, unknown>>().default({}).notNull(),
    imagesJson: jsonb('images_json').$type<string[]>().default([]).notNull(),
    status: varchar('status', { length: 32 }).notNull().default('DRAFT'),
    moderationReason: text('moderation_reason'),
    moderatedByAdminId: uuid('moderated_by_admin_id'),
    moderatedAt: timestamp('moderated_at', { withTimezone: true }),
    supportsGymPickup: boolean('supports_gym_pickup').notNull().default(true),
    supportsSelfDelivery: boolean('supports_self_delivery').notNull().default(false),
    supportsPlatformCourier: boolean('supports_platform_courier').notNull().default(false),
    avgRatingMilli: integer('avg_rating_milli').notNull().default(0),
    reviewCount: integer('review_count').notNull().default(0),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    sellerStatusIdx: index('idx_mp_products_seller_status').on(table.sellerId, table.status),
    gymStatusIdx: index('idx_mp_products_gym_status').on(table.gymId, table.status),
    categoryStatusIdx: index('idx_mp_products_cat_status').on(table.category, table.status),
  })
);

export const marketplaceProductVariants = pgTable(
  'marketplace_product_variants',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    productId: uuid('product_id')
      .notNull()
      .references(() => marketplaceProducts.id, { onDelete: 'cascade' }),
    sku: varchar('sku', { length: 80 }).notNull(),
    flavour: varchar('flavour', { length: 80 }),
    sizeLabel: varchar('size_label', { length: 80 }),
    mrpMinor: bigint('mrp_minor', { mode: 'number' }).notNull(),
    priceMinor: bigint('price_minor', { mode: 'number' }).notNull(),
    gstRateBps: integer('gst_rate_bps').notNull().default(1800),
    hsnCode: varchar('hsn_code', { length: 16 }),
    weightGrams: integer('weight_grams').notNull().default(0),
    stockQty: integer('stock_qty').notNull().default(0),
    reservedQty: integer('reserved_qty').notNull().default(0),
    batchNumber: varchar('batch_number', { length: 80 }),
    expiryDate: date('expiry_date'),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    productSkuUid: uniqueIndex('idx_mp_variants_product_sku').on(table.productId, table.sku),
    productIdx: index('idx_mp_variants_product').on(table.productId),
  })
);

export const marketplaceInventoryReservations = pgTable(
  'marketplace_inventory_reservations',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    variantId: uuid('variant_id')
      .notNull()
      .references(() => marketplaceProductVariants.id, { onDelete: 'cascade' }),
    orderId: uuid('order_id'),
    memberId: uuid('member_id')
      .notNull()
      .references(() => gymMembers.id, { onDelete: 'cascade' }),
    qty: integer('qty').notNull(),
    status: varchar('status', { length: 32 }).notNull().default('HELD'),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    variantStatusIdx: index('idx_mp_res_variant_status').on(table.variantId, table.status),
    expiryIdx: index('idx_mp_res_expires').on(table.expiresAt),
  })
);

export const marketplaceModerationLogs = pgTable(
  'marketplace_moderation_logs',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    entityType: varchar('entity_type', { length: 32 }).notNull(),
    entityId: uuid('entity_id').notNull(),
    action: varchar('action', { length: 40 }).notNull(),
    reason: text('reason'),
    flagsTriggered: jsonb('flags_triggered').$type<string[]>().default([]).notNull(),
    actorAdminId: uuid('actor_admin_id'),
    actorType: varchar('actor_type', { length: 32 }).notNull().default('ADMIN'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    entityIdx: index('idx_mp_mod_entity').on(table.entityType, table.entityId, table.createdAt),
  })
);

export const marketplaceCarts = pgTable(
  'marketplace_carts',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    gymId: uuid('gym_id')
      .notNull()
      .references(() => gyms.id, { onDelete: 'cascade' }),
    memberId: uuid('member_id')
      .notNull()
      .references(() => gymMembers.id, { onDelete: 'cascade' }),
    status: varchar('status', { length: 24 }).notNull().default('ACTIVE'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    memberIdx: index('idx_mp_carts_gym_member').on(table.gymId, table.memberId, table.status),
  })
);

export const marketplaceCartItems = pgTable(
  'marketplace_cart_items',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    cartId: uuid('cart_id')
      .notNull()
      .references(() => marketplaceCarts.id, { onDelete: 'cascade' }),
    variantId: uuid('variant_id')
      .notNull()
      .references(() => marketplaceProductVariants.id, { onDelete: 'cascade' }),
    qty: integer('qty').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    cartVariantUid: uniqueIndex('idx_mp_cart_items_unique').on(table.cartId, table.variantId),
  })
);

export const marketplaceOrders = pgTable(
  'marketplace_orders',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    orderNumber: varchar('order_number', { length: 48 }).notNull().unique(),
    checkoutGroupId: uuid('checkout_group_id').notNull(),
    gymId: uuid('gym_id')
      .notNull()
      .references(() => gyms.id, { onDelete: 'cascade' }),
    memberId: uuid('member_id')
      .notNull()
      .references(() => gymMembers.id, { onDelete: 'cascade' }),
    sellerId: uuid('seller_id')
      .notNull()
      .references(() => marketplaceSellers.id, { onDelete: 'restrict' }),
    fulfilmentMode: varchar('fulfilment_mode', { length: 32 }).notNull(),
    paymentMethod: varchar('payment_method', { length: 32 }).notNull(),
    status: varchar('status', { length: 32 }).notNull().default('PLACED'),
    subtotalMinor: bigint('subtotal_minor', { mode: 'number' }).notNull(),
    discountMinor: bigint('discount_minor', { mode: 'number' }).notNull().default(0),
    shippingMinor: bigint('shipping_minor', { mode: 'number' }).notNull().default(0),
    gstTotalMinor: bigint('gst_total_minor', { mode: 'number' }).notNull().default(0),
    totalMinor: bigint('total_minor', { mode: 'number' }).notNull(),
    coinsRedeemed: integer('coins_redeemed').notNull().default(0),
    coinDiscountMinor: bigint('coin_discount_minor', { mode: 'number' }).notNull().default(0),
    streakDiscountMinor: bigint('streak_discount_minor', { mode: 'number' }).notNull().default(0),
    xpEarned: integer('xp_earned').notNull().default(0),
    coinsEarned: integer('coins_earned').notNull().default(0),
    commissionBps: integer('commission_bps').notNull().default(1000),
    commissionMinor: bigint('commission_minor', { mode: 'number' }).notNull().default(0),
    netSellerPayableMinor: bigint('net_seller_payable_minor', { mode: 'number' }).notNull().default(0),
    pickupOtpHash: varchar('pickup_otp_hash', { length: 64 }),
    pickupOtpLast4Hint: varchar('pickup_otp_last4_hint', { length: 4 }),
    pickupOtpAttempts: integer('pickup_otp_attempts').notNull().default(0),
    pickupOtpExpiresAt: timestamp('pickup_otp_expires_at', { withTimezone: true }),
    pickupOtpLockedUntil: timestamp('pickup_otp_locked_until', { withTimezone: true }),
    buyerName: varchar('buyer_name', { length: 255 }).notNull(),
    buyerPhone: varchar('buyer_phone', { length: 32 }).notNull(),
    shippingAddressJson: jsonb('shipping_address_json').$type<Record<string, unknown>>().default({}).notNull(),
    buyerPiiRedactedAt: timestamp('buyer_pii_redacted_at', { withTimezone: true }),
    deliveredAt: timestamp('delivered_at', { withTimezone: true }),
    returnWindowEndsAt: timestamp('return_window_ends_at', { withTimezone: true }),
    cancelledReason: text('cancelled_reason'),
    invoiceId: uuid('invoice_id').references(() => invoices.id, { onDelete: 'set null' }),
    invoiceNumber: varchar('invoice_number', { length: 64 }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    sellerStatusIdx: index('idx_mp_orders_seller_status').on(table.sellerId, table.status, table.createdAt),
    memberIdx: index('idx_mp_orders_member').on(table.memberId, table.createdAt),
    checkoutGroupIdx: index('idx_mp_orders_checkout_group').on(table.checkoutGroupId),
  })
);

export const marketplaceOrderItems = pgTable(
  'marketplace_order_items',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    orderId: uuid('order_id')
      .notNull()
      .references(() => marketplaceOrders.id, { onDelete: 'cascade' }),
    productId: uuid('product_id')
      .notNull()
      .references(() => marketplaceProducts.id, { onDelete: 'restrict' }),
    variantId: uuid('variant_id')
      .notNull()
      .references(() => marketplaceProductVariants.id, { onDelete: 'restrict' }),
    titleSnapshot: varchar('title_snapshot', { length: 255 }).notNull(),
    skuSnapshot: varchar('sku_snapshot', { length: 80 }).notNull(),
    variantLabelSnapshot: varchar('variant_label_snapshot', { length: 120 }),
    hsnSnapshot: varchar('hsn_snapshot', { length: 16 }),
    gstRateBpsSnapshot: integer('gst_rate_bps_snapshot').notNull().default(1800),
    qty: integer('qty').notNull(),
    unitPriceMinor: bigint('unit_price_minor', { mode: 'number' }).notNull(),
    taxMinor: bigint('tax_minor', { mode: 'number' }).notNull().default(0),
    lineTotalMinor: bigint('line_total_minor', { mode: 'number' }).notNull(),
  },
  (table) => ({
    orderIdx: index('idx_mp_order_items_order').on(table.orderId),
  })
);

export const marketplaceShipments = pgTable(
  'marketplace_shipments',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    orderId: uuid('order_id')
      .notNull()
      .unique()
      .references(() => marketplaceOrders.id, { onDelete: 'cascade' }),
    fulfilmentMode: varchar('fulfilment_mode', { length: 32 }).notNull(),
    provider: varchar('provider', { length: 40 }).notNull().default('GYM_COUNTER'),
    awbNumber: varchar('awb_number', { length: 100 }),
    trackingUrl: text('tracking_url'),
    courierName: varchar('courier_name', { length: 100 }),
    status: varchar('status', { length: 32 }).notNull().default('CREATED'),
    proofOfDeliveryUrl: text('proof_of_delivery_url'),
    lastWebhookAt: timestamp('last_webhook_at', { withTimezone: true }),
    metaJson: jsonb('meta_json').$type<Record<string, unknown>>().default({}).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    awbIdx: index('idx_mp_shipments_awb').on(table.awbNumber),
  })
);

export const marketplaceReturns = pgTable(
  'marketplace_returns',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    orderId: uuid('order_id')
      .notNull()
      .references(() => marketplaceOrders.id, { onDelete: 'cascade' }),
    memberId: uuid('member_id')
      .notNull()
      .references(() => gymMembers.id, { onDelete: 'cascade' }),
    reasonCode: varchar('reason_code', { length: 64 }).notNull(),
    description: text('description'),
    evidenceUrlsJson: jsonb('evidence_urls_json').$type<string[]>().default([]).notNull(),
    status: varchar('status', { length: 32 }).notNull().default('REQUESTED'),
    refundAmountMinor: bigint('refund_amount_minor', { mode: 'number' }).notNull().default(0),
    refundUtr: varchar('refund_utr', { length: 64 }),
    resolutionNotes: text('resolution_notes'),
    resolvedByAdminId: uuid('resolved_by_admin_id'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    orderIdx: index('idx_mp_returns_order').on(table.orderId),
    statusIdx: index('idx_mp_returns_status').on(table.status),
  })
);

export const marketplaceDisputes = pgTable(
  'marketplace_disputes',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    orderId: uuid('order_id')
      .notNull()
      .references(() => marketplaceOrders.id, { onDelete: 'cascade' }),
    raisedByActorType: varchar('raised_by_actor_type', { length: 24 }).notNull(),
    raisedById: uuid('raised_by_id').notNull(),
    subject: varchar('subject', { length: 200 }).notNull(),
    description: text('description').notNull(),
    status: varchar('status', { length: 32 }).notNull().default('OPEN'),
    resolutionNotes: text('resolution_notes'),
    assignedAdminId: uuid('assigned_admin_id'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    orderIdx: index('idx_mp_disputes_order').on(table.orderId),
    statusIdx: index('idx_mp_disputes_status').on(table.status),
  })
);

export const marketplaceReviews = pgTable(
  'marketplace_reviews',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    orderId: uuid('order_id')
      .notNull()
      .references(() => marketplaceOrders.id, { onDelete: 'cascade' }),
    productId: uuid('product_id')
      .notNull()
      .references(() => marketplaceProducts.id, { onDelete: 'cascade' }),
    memberId: uuid('member_id')
      .notNull()
      .references(() => gymMembers.id, { onDelete: 'cascade' }),
    rating: integer('rating').notNull(),
    title: varchar('title', { length: 120 }),
    comment: text('comment'),
    status: varchar('status', { length: 24 }).notNull().default('PUBLISHED'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    uniqueOrderProductMember: uniqueIndex('idx_mp_reviews_order_product_member').on(
      table.orderId,
      table.productId,
      table.memberId
    ),
    productIdx: index('idx_mp_reviews_product').on(table.productId, table.status),
  })
);

export const marketplacePayments = pgTable(
  'marketplace_payments',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    checkoutGroupId: uuid('checkout_group_id').notNull(),
    memberId: uuid('member_id')
      .notNull()
      .references(() => gymMembers.id, { onDelete: 'cascade' }),
    gymId: uuid('gym_id')
      .notNull()
      .references(() => gyms.id, { onDelete: 'cascade' }),
    paymentMethod: varchar('payment_method', { length: 32 }).notNull(),
    companyAccountId: uuid('company_account_id'),
    companyUpiVpaSnapshot: varchar('company_upi_vpa_snapshot', { length: 255 }),
    amountMinor: bigint('amount_minor', { mode: 'number' }).notNull(),
    utrReference: varchar('utr_reference', { length: 64 }),
    proofImageUrl: text('proof_image_url'),
    payerName: varchar('payer_name', { length: 150 }),
    status: varchar('status', { length: 32 }).notNull().default('AWAITING_UTR'),
    rejectionReason: text('rejection_reason'),
    verifiedByAdminId: uuid('verified_by_admin_id'),
    verifiedAt: timestamp('verified_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    checkoutGroupIdx: index('idx_mp_payments_checkout').on(table.checkoutGroupId),
    statusIdx: index('idx_mp_payments_status').on(table.status, table.createdAt),
  })
);

export const marketplaceLedgerEntries = pgTable(
  'marketplace_ledger_entries',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    sellerId: uuid('seller_id')
      .notNull()
      .references(() => marketplaceSellers.id, { onDelete: 'restrict' }),
    orderId: uuid('order_id').references(() => marketplaceOrders.id, { onDelete: 'set null' }),
    payoutId: uuid('payout_id'),
    entryType: varchar('entry_type', { length: 40 }).notNull(),
    amountMinor: bigint('amount_minor', { mode: 'number' }).notNull(),
    currency: varchar('currency', { length: 3 }).notNull().default('INR'),
    notes: text('notes'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    sellerIdx: index('idx_mp_ledger_seller').on(table.sellerId, table.createdAt),
  })
);

export const marketplacePayouts = pgTable(
  'marketplace_payouts',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    sellerId: uuid('seller_id')
      .notNull()
      .references(() => marketplaceSellers.id, { onDelete: 'restrict' }),
    orderId: uuid('order_id').references(() => marketplaceOrders.id, { onDelete: 'set null' }),
    grossMinor: bigint('gross_minor', { mode: 'number' }).notNull(),
    commissionMinor: bigint('commission_minor', { mode: 'number' }).notNull(),
    tdsTcsMinor: bigint('tds_tcs_minor', { mode: 'number' }).notNull().default(0),
    netPayableMinor: bigint('net_payable_minor', { mode: 'number' }).notNull(),
    status: varchar('status', { length: 32 }).notNull().default('HOLD_RETURN_WINDOW'),
    holdUntil: timestamp('hold_until', { withTimezone: true }),
    settlementMode: varchar('settlement_mode', { length: 32 }),
    destinationMasked: varchar('destination_masked', { length: 120 }),
    settlementUtr: varchar('settlement_utr', { length: 64 }),
    failureReason: text('failure_reason'),
    initiatedByAdminId: uuid('initiated_by_admin_id'),
    settledAt: timestamp('settled_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    sellerStatusIdx: index('idx_mp_payouts_seller_status').on(table.sellerId, table.status),
    statusHoldIdx: index('idx_mp_payouts_status_hold').on(table.status, table.holdUntil),
  })
);

export const marketplaceSellerAdWallets = pgTable('marketplace_seller_ad_wallets', {
  sellerId: uuid('seller_id')
    .primaryKey()
    .references(() => marketplaceSellers.id, { onDelete: 'cascade' }),
  balanceMinor: bigint('balance_minor', { mode: 'number' }).notNull().default(0),
  totalSpentMinor: bigint('total_spent_minor', { mode: 'number' }).notNull().default(0),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const marketplaceLoyaltyRules = pgTable('marketplace_loyalty_rules', {
  id: uuid('id').primaryKey().defaultRandom(),
  gymId: uuid('gym_id').references(() => gyms.id, { onDelete: 'cascade' }),
  xpPer100Inr: integer('xp_per_100_inr').notNull().default(10),
  coinsPer100Inr: integer('coins_per_100_inr').notNull().default(5),
  maxCoinRedeemBps: integer('max_coin_redeem_bps').notNull().default(2000),
  streakDiscountTiersJson: jsonb('streak_discount_tiers_json')
    .$type<Array<{ minStreakDays: number; discountBps: number }>>()
    .default([
      { minStreakDays: 7, discountBps: 500 },
      { minStreakDays: 30, discountBps: 1000 },
    ])
    .notNull(),
  isActive: boolean('is_active').notNull().default(true),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
});

export const marketplaceCoinLedger = pgTable(
  'marketplace_coin_ledger',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    gymId: uuid('gym_id')
      .notNull()
      .references(() => gyms.id, { onDelete: 'cascade' }),
    memberId: uuid('member_id')
      .notNull()
      .references(() => gymMembers.id, { onDelete: 'cascade' }),
    orderId: uuid('order_id').references(() => marketplaceOrders.id, { onDelete: 'set null' }),
    entryType: varchar('entry_type', { length: 24 }).notNull(),
    coinsDelta: integer('coins_delta').notNull(),
    reason: varchar('reason', { length: 120 }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    memberIdx: index('idx_mp_coin_member').on(table.gymId, table.memberId, table.createdAt),
  })
);

export const marketplaceXpLedger = pgTable(
  'marketplace_xp_ledger',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    gymId: uuid('gym_id')
      .notNull()
      .references(() => gyms.id, { onDelete: 'cascade' }),
    memberId: uuid('member_id')
      .notNull()
      .references(() => gymMembers.id, { onDelete: 'cascade' }),
    orderId: uuid('order_id').references(() => marketplaceOrders.id, { onDelete: 'set null' }),
    xpDelta: integer('xp_delta').notNull(),
    reason: varchar('reason', { length: 120 }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => ({
    memberIdx: index('idx_mp_xp_member').on(table.gymId, table.memberId, table.createdAt),
  })
);

export const marketplaceMediaAssets = pgTable(
  'marketplace_media_assets',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    sellerId: uuid('seller_id')
      .notNull()
      .references(() => marketplaceSellers.id, { onDelete: 'cascade' }),
    productId: uuid('product_id').references(() => marketplaceProducts.id, {
      onDelete: 'set null',
    }),
    kycDocId: uuid('kyc_doc_id').references(() => marketplaceSellerKyc.id, {
      onDelete: 'set null',
    }),
    category: varchar('category', { length: 32 }).notNull(), // PRODUCT_IMAGE | KYC_DOCUMENT
    storageKey: text('storage_key').notNull(),
    originalName: varchar('original_name', { length: 255 }).notNull(),
    mimeType: varchar('mime_type', { length: 80 }).notNull(),
    fileSizeBytes: integer('file_size_bytes').notNull().default(0),
    sha256: varchar('sha256', { length: 64 }),
    status: varchar('status', { length: 24 }).notNull().default('INITIATED'), // INITIATED | UPLOADED | ATTACHED | FAILED | DELETED
    idempotencyKey: varchar('idempotency_key', { length: 128 }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    completedAt: timestamp('completed_at', { withTimezone: true }),
  },
  (table) => ({
    sellerIdx: index('idx_mp_media_seller').on(table.sellerId, table.category, table.status),
    idempotencyUid: uniqueIndex('uidx_mp_media_seller_idem').on(
      table.sellerId,
      table.idempotencyKey
    ),
  })
);
