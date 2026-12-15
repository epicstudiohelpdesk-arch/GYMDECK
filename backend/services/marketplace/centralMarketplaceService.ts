/**
 * GymDeck Central — Marketplace Governance, Payment Verification, Payouts & Analytics Service
 */

import { desc, eq } from 'drizzle-orm';
import { db } from '../../shared/database';
import {
  gyms,
  marketplaceDisputes,
  marketplaceOrders,
  marketplacePayments,
  marketplacePayouts,
  marketplaceProducts,
  marketplaceReturns,
  marketplaceSellers,
} from '../../shared/database/schema';
import { getCentralDatabase, centralSchema } from '../../shared/central-database';
import { AppError } from '../../shared/errors';
import { encryptField, last4 } from '../../shared/security/fieldEncryption';
import { UPI_VPA_RE } from './types';
import { marketplaceFulfilmentService } from './fulfilmentService';
import { marketplaceSellerService } from './sellerService';
import {
  invalidateMarketplaceGovernanceCaches,
  marketplaceRealtimeHub,
} from './cacheAndEvents';

export class CentralMarketplaceService {
  /**
   * Executive analytics funnel, GMV, commission earned, pending queues, and ad revenue.
   */
  async getDashboardOverview() {
    await marketplaceFulfilmentService.releaseMaturedPayoutHolds();

    const centralDb = getCentralDatabase();
    const [allSellers, products, orders, payments, returns, disputes, payouts, campaigns] =
      await Promise.all([
        db.select().from(marketplaceSellers),
        db.select().from(marketplaceProducts),
        db.select().from(marketplaceOrders),
        db.select().from(marketplacePayments),
        db.select().from(marketplaceReturns),
        db.select().from(marketplaceDisputes),
        db.select().from(marketplacePayouts),
        centralDb.select().from(centralSchema.marketplaceSponsoredCampaigns),
      ]);

    const sellers = allSellers.filter(
      (s) => !(s.status === 'SUSPENDED' && s.suspensionReason === 'DELETED_BY_OWNER')
    );

    const paidOrders = orders.filter((o) => !['PLACED', 'CANCELLED'].includes(o.status));
    const gmvMinor = paidOrders.reduce((sum, o) => sum + o.totalMinor, 0);
    const commissionEarnedMinor = paidOrders.reduce((sum, o) => sum + o.commissionMinor, 0);
    const adRevenueMinor = campaigns.reduce((sum, c) => sum + c.spentMinor, 0);

    const sellersWithLiveProduct = new Set(
      products.filter((p) => p.status === 'LIVE').map((p) => p.sellerId)
    );
    const sellersWithFirstSale = new Set(paidOrders.map((o) => o.sellerId));

    return {
      funnel: {
        appliedSellers: sellers.length,
        approvedSellers: sellers.filter((s) => s.status === 'APPROVED').length,
        sellersWithLiveProducts: sellersWithLiveProduct.size,
        sellersWithFirstSale: sellersWithFirstSale.size,
      },
      financials: {
        totalOrders: paidOrders.length,
        gmvMinor,
        commissionEarnedMinor,
        adRevenueMinor,
        pendingPayoutHoldMinor: payouts
          .filter((p) => p.status === 'HOLD_RETURN_WINDOW')
          .reduce((sum, p) => sum + p.netPayableMinor, 0),
        eligiblePayoutMinor: payouts
          .filter((p) => p.status === 'ELIGIBLE')
          .reduce((sum, p) => sum + p.netPayableMinor, 0),
        settledPayoutMinor: payouts
          .filter((p) => p.status === 'SETTLED')
          .reduce((sum, p) => sum + p.netPayableMinor, 0),
      },
      queues: {
        sellersPendingReview: sellers.filter((s) =>
          ['UNDER_REVIEW', 'KYC_PENDING'].includes(s.status)
        ).length,
        productsPendingModeration: products.filter((p) => p.status === 'PENDING_REVIEW').length,
        paymentsAwaitingVerification: payments.filter((p) => p.status === 'UNDER_REVIEW').length,
        openReturns: returns.filter((r) => !['REJECTED', 'REFUNDED', 'CLOSED'].includes(r.status)).length,
        openDisputes: disputes.filter((d) => ['OPEN', 'UNDER_REVIEW'].includes(d.status)).length,
        eligiblePayoutsCount: payouts.filter((p) => p.status === 'ELIGIBLE').length,
      },
    };
  }

  async listPaymentsForVerification(statusFilter?: string) {
    const rows = await db
      .select({
        payment: marketplacePayments,
        gymName: gyms.name,
      })
      .from(marketplacePayments)
      .leftJoin(gyms, eq(marketplacePayments.gymId, gyms.id))
      .orderBy(desc(marketplacePayments.createdAt));

    const filtered = statusFilter ? rows.filter((r) => r.payment.status === statusFilter) : rows;
    return filtered.map((r) => ({
      ...r.payment,
      gymName: r.gymName,
    }));
  }

  async listReturnsAndDisputes() {
    const returns = await db
      .select({
        ret: marketplaceReturns,
        orderNumber: marketplaceOrders.orderNumber,
        sellerId: marketplaceOrders.sellerId,
      })
      .from(marketplaceReturns)
      .innerJoin(marketplaceOrders, eq(marketplaceReturns.orderId, marketplaceOrders.id))
      .orderBy(desc(marketplaceReturns.createdAt));

    const disputes = await db
      .select({
        dispute: marketplaceDisputes,
        orderNumber: marketplaceOrders.orderNumber,
      })
      .from(marketplaceDisputes)
      .innerJoin(marketplaceOrders, eq(marketplaceDisputes.orderId, marketplaceOrders.id))
      .orderBy(desc(marketplaceDisputes.createdAt));

    return { returns, disputes };
  }

  async resolveDispute(params: {
    disputeId: string;
    adminId: string;
    status: 'UNDER_REVIEW' | 'RESOLVED_BUYER' | 'RESOLVED_SELLER' | 'CLOSED';
    notes: string;
  }) {
    const [updated] = await db
      .update(marketplaceDisputes)
      .set({
        status: params.status,
        resolutionNotes: params.notes.trim(),
        assignedAdminId: params.adminId,
        updatedAt: new Date(),
      })
      .where(eq(marketplaceDisputes.id, params.disputeId))
      .returning();
    if (!updated) throw AppError.notFound('Dispute not found.');
    return updated;
  }

  async listPayoutsForAdmin(statusFilter?: string) {
    await marketplaceFulfilmentService.releaseMaturedPayoutHolds();

    const rows = await db
      .select({
        payout: marketplacePayouts,
        sellerName: marketplaceSellers.displayName,
        sellerBusinessName: marketplaceSellers.businessName,
        orderNumber: marketplaceOrders.orderNumber,
      })
      .from(marketplacePayouts)
      .innerJoin(marketplaceSellers, eq(marketplacePayouts.sellerId, marketplaceSellers.id))
      .leftJoin(marketplaceOrders, eq(marketplacePayouts.orderId, marketplaceOrders.id))
      .orderBy(desc(marketplacePayouts.createdAt));

    const filtered = statusFilter ? rows.filter((r) => r.payout.status === statusFilter) : rows;
    const enriched = [];
    for (const r of filtered) {
      const dest = await marketplaceSellerService.getDecryptedPayoutDestination(r.payout.sellerId);
      enriched.push({
        ...r.payout,
        sellerName: r.sellerName,
        sellerBusinessName: r.sellerBusinessName,
        orderNumber: r.orderNumber,
        settlementDestination: dest,
      });
    }
    return enriched;
  }

  async getGovernanceConfig() {
    const centralDb = getCentralDatabase();
    const [flags] = await centralDb
      .select()
      .from(centralSchema.marketplaceFeatureFlags)
      .where(eq(centralSchema.marketplaceFeatureFlags.flagKey, 'global'))
      .limit(1);

    const [commissionRule] = await centralDb
      .select()
      .from(centralSchema.marketplaceCommissionRules)
      .where(eq(centralSchema.marketplaceCommissionRules.isActive, true))
      .limit(1);

    const companyAccounts = await centralDb
      .select()
      .from(centralSchema.centralCompanyBankAccounts)
      .orderBy(desc(centralSchema.centralCompanyBankAccounts.isPrimary));

    const adRateCards = await centralDb.select().from(centralSchema.marketplaceAdRateCards);
    const campaigns = await centralDb
      .select()
      .from(centralSchema.marketplaceSponsoredCampaigns)
      .orderBy(desc(centralSchema.marketplaceSponsoredCampaigns.createdAt));

    return {
      featureFlags: flags || null,
      commissionRule: commissionRule || null,
      companyAccounts: companyAccounts.map((a) => ({
        id: a.id,
        label: a.label,
        beneficiaryName: a.beneficiaryName,
        upiVpa: a.upiVpa,
        bankName: a.bankName,
        accountNumberLast4: a.accountNumberLast4,
        ifscCode: a.ifscCode,
        isPrimary: a.isPrimary,
        isActive: a.isActive,
      })),
      adRateCards,
      sponsoredCampaigns: campaigns,
    };
  }

  async updateFeatureFlags(
    adminId: string,
    patch: Partial<{
      phaseP1Enabled: boolean;
      phaseP2Enabled: boolean;
      phaseP3Enabled: boolean;
      allowExternalSuppliers: boolean;
      allowSponsoredAds: boolean;
      allowPlatformCourier: boolean;
      perGymOverridesJson: Record<string, any>;
    }>
  ) {
    const centralDb = getCentralDatabase();
    const [updated] = await centralDb
      .update(centralSchema.marketplaceFeatureFlags)
      .set({
        ...patch,
        updatedByAdminId: adminId,
        updatedAt: new Date(),
      })
      .where(eq(centralSchema.marketplaceFeatureFlags.flagKey, 'global'))
      .returning();
    invalidateMarketplaceGovernanceCaches();
    marketplaceRealtimeHub.publish({
      type: 'flags.updated',
      meta: { updatedFields: Object.keys(patch) },
    });
    return updated;
  }

  async updateCommissionRule(patch: {
    defaultCommissionBps?: number;
    holdDays?: number;
    enforceTcs?: boolean;
    gstTcsBps?: number;
  }) {
    if (
      patch.defaultCommissionBps !== undefined &&
      (patch.defaultCommissionBps < 0 || patch.defaultCommissionBps > 5000)
    ) {
      throw AppError.validation('Commission rate must be between 0 and 5000 bps (50%).');
    }
    if (patch.holdDays !== undefined && (patch.holdDays < 0 || patch.holdDays > 30)) {
      throw AppError.validation('Hold days must be between 0 and 30 days.');
    }

    const centralDb = getCentralDatabase();
    const [existing] = await centralDb
      .select()
      .from(centralSchema.marketplaceCommissionRules)
      .where(eq(centralSchema.marketplaceCommissionRules.isActive, true))
      .limit(1);

    if (!existing) {
      const [created] = await centralDb
        .insert(centralSchema.marketplaceCommissionRules)
        .values({
          ruleName: 'Platform Marketplace Rule',
          defaultCommissionBps: patch.defaultCommissionBps ?? 1000,
          holdDays: patch.holdDays ?? 7,
          enforceTcs: patch.enforceTcs ?? false,
          gstTcsBps: patch.gstTcsBps ?? 100,
          isActive: true,
        })
        .returning();
      return created;
    }

    const [updated] = await centralDb
      .update(centralSchema.marketplaceCommissionRules)
      .set({ ...patch, updatedAt: new Date() })
      .where(eq(centralSchema.marketplaceCommissionRules.id, existing.id))
      .returning();
    invalidateMarketplaceGovernanceCaches();
    marketplaceRealtimeHub.publish({
      type: 'flags.updated',
      meta: { updatedFields: Object.keys(patch) },
    });
    return updated;
  }

  async upsertCompanyBankAccount(input: {
    id?: string;
    label: string;
    beneficiaryName: string;
    upiVpa: string;
    bankName?: string;
    accountNumber?: string;
    ifscCode?: string;
    isPrimary?: boolean;
  }) {
    const vpa = input.upiVpa.trim();
    if (!UPI_VPA_RE.test(vpa)) {
      throw AppError.validation('Invalid Company UPI VPA format.');
    }
    const centralDb = getCentralDatabase();

    if (input.isPrimary) {
      await centralDb
        .update(centralSchema.centralCompanyBankAccounts)
        .set({ isPrimary: false, updatedAt: new Date() });
    }

    if (input.id) {
      const [updated] = await centralDb
        .update(centralSchema.centralCompanyBankAccounts)
        .set({
          label: input.label.trim(),
          beneficiaryName: input.beneficiaryName.trim(),
          upiVpa: vpa,
          bankName: input.bankName?.trim() || null,
          accountNumberEnc: input.accountNumber ? encryptField(input.accountNumber.trim()) : undefined,
          accountNumberLast4: input.accountNumber ? last4(input.accountNumber.trim()) : undefined,
          ifscCode: input.ifscCode?.trim().toUpperCase() || null,
          isPrimary: input.isPrimary ?? true,
          updatedAt: new Date(),
        })
        .where(eq(centralSchema.centralCompanyBankAccounts.id, input.id))
        .returning();
      return updated;
    }

    const [created] = await centralDb
      .insert(centralSchema.centralCompanyBankAccounts)
      .values({
        label: input.label.trim(),
        beneficiaryName: input.beneficiaryName.trim(),
        upiVpa: vpa,
        bankName: input.bankName?.trim() || null,
        accountNumberEnc: input.accountNumber ? encryptField(input.accountNumber.trim()) : null,
        accountNumberLast4: input.accountNumber ? last4(input.accountNumber.trim()) : null,
        ifscCode: input.ifscCode?.trim().toUpperCase() || null,
        isPrimary: input.isPrimary ?? true,
        isActive: true,
      })
      .returning();
    return created;
  }

  async updateAdRateCard(id: string, unitPriceMinor: number, minBudgetMinor: number) {
    const centralDb = getCentralDatabase();
    const [updated] = await centralDb
      .update(centralSchema.marketplaceAdRateCards)
      .set({ unitPriceMinor, minBudgetMinor, updatedAt: new Date() })
      .where(eq(centralSchema.marketplaceAdRateCards.id, id))
      .returning();
    if (!updated) throw AppError.notFound('Ad rate card not found.');
    return updated;
  }
}

export const centralMarketplaceService = new CentralMarketplaceService();
