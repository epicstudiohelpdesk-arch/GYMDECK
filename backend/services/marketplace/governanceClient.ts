/**
 * GymDeck Marketplace — Central DB Governance Bridge
 *
 * Reads Company UPI receiving accounts, per-gym phase feature flags,
 * commission & return hold rules, and sponsored ad settings from Central DB
 * with safe in-memory fallback defaults for isolated tests or offline resilience.
 */

import { eq, desc, and, sql } from 'drizzle-orm';
import { getCentralDatabase, centralSchema } from '../../shared/central-database';

export interface EffectiveMarketplaceFlags {
  phaseP1Enabled: boolean;
  phaseP2Enabled: boolean;
  phaseP3Enabled: boolean;
  allowExternalSuppliers: boolean;
  allowSponsoredAds: boolean;
  allowPlatformCourier: boolean;
}

export interface EffectiveCommissionPolicy {
  defaultCommissionBps: number;
  holdDays: number;
  gstTcsBps: number;
  enforceTcs: boolean;
  categoryOverrides: Record<string, number>;
}

export interface CompanyUpiAccount {
  id: string;
  label: string;
  beneficiaryName: string;
  upiVpa: string;
  bankName: string | null;
  accountNumberLast4: string | null;
  ifscCode: string | null;
  isPrimary: boolean;
}

const DEFAULT_FLAGS: EffectiveMarketplaceFlags = {
  phaseP1Enabled: true,
  phaseP2Enabled: true,
  phaseP3Enabled: false,
  allowExternalSuppliers: false,
  allowSponsoredAds: false,
  allowPlatformCourier: false,
};

const DEFAULT_COMMISSION: EffectiveCommissionPolicy = {
  defaultCommissionBps: 1000, // 10%
  holdDays: 7, // 7-day return hold
  gstTcsBps: 100,
  enforceTcs: false,
  categoryOverrides: {},
};

const DEFAULT_COMPANY_ACCOUNT: CompanyUpiAccount = {
  id: '00000000-0000-0000-0000-000000000001',
  label: 'GymDeck Marketplace UPI',
  beneficiaryName: 'GymDeck Commerce Pvt Ltd',
  upiVpa: process.env.COMPANY_MARKETPLACE_UPI_VPA || 'gymdeck.marketplace@icici',
  bankName: 'ICICI Bank',
  accountNumberLast4: null,
  ifscCode: null,
  isPrimary: true,
};

export async function getEffectiveFeatureFlags(gymId?: string | null): Promise<EffectiveMarketplaceFlags> {
  try {
    const centralDb = getCentralDatabase();
    const [row] = await centralDb
      .select()
      .from(centralSchema.marketplaceFeatureFlags)
      .where(eq(centralSchema.marketplaceFeatureFlags.flagKey, 'global'))
      .limit(1);

    if (!row) return DEFAULT_FLAGS;
    const base: EffectiveMarketplaceFlags = {
      phaseP1Enabled: row.phaseP1Enabled,
      phaseP2Enabled: row.phaseP2Enabled,
      phaseP3Enabled: row.phaseP3Enabled,
      allowExternalSuppliers: row.allowExternalSuppliers,
      allowSponsoredAds: row.allowSponsoredAds,
      allowPlatformCourier: row.allowPlatformCourier,
    };

    if (gymId && row.perGymOverridesJson && row.perGymOverridesJson[gymId]) {
      return { ...base, ...row.perGymOverridesJson[gymId] };
    }
    return base;
  } catch {
    return DEFAULT_FLAGS;
  }
}

export async function getActiveCommissionPolicy(): Promise<EffectiveCommissionPolicy> {
  try {
    const centralDb = getCentralDatabase();
    const [rule] = await centralDb
      .select()
      .from(centralSchema.marketplaceCommissionRules)
      .where(eq(centralSchema.marketplaceCommissionRules.isActive, true))
      .orderBy(desc(centralSchema.marketplaceCommissionRules.updatedAt))
      .limit(1);

    if (!rule) return DEFAULT_COMMISSION;
    return {
      defaultCommissionBps: rule.defaultCommissionBps,
      holdDays: rule.holdDays,
      gstTcsBps: rule.gstTcsBps,
      enforceTcs: rule.enforceTcs,
      categoryOverrides: rule.categoryOverridesJson || {},
    };
  } catch {
    return DEFAULT_COMMISSION;
  }
}

export async function getPrimaryCompanyUpiAccount(): Promise<CompanyUpiAccount> {
  try {
    const centralDb = getCentralDatabase();
    const rows = await centralDb
      .select()
      .from(centralSchema.centralCompanyBankAccounts)
      .where(eq(centralSchema.centralCompanyBankAccounts.isActive, true))
      .orderBy(desc(centralSchema.centralCompanyBankAccounts.isPrimary), desc(centralSchema.centralCompanyBankAccounts.createdAt))
      .limit(1);

    const acc = rows[0];
    if (!acc) return DEFAULT_COMPANY_ACCOUNT;
    return {
      id: acc.id,
      label: acc.label,
      beneficiaryName: acc.beneficiaryName,
      upiVpa: acc.upiVpa,
      bankName: acc.bankName,
      accountNumberLast4: acc.accountNumberLast4,
      ifscCode: acc.ifscCode,
      isPrimary: acc.isPrimary,
    };
  } catch {
    return DEFAULT_COMPANY_ACCOUNT;
  }
}

/**
 * Fetch active sponsored product campaigns eligible for interleaving into Member Shop results.
 * Respects `allowSponsoredAds` flag and enforces status = 'ACTIVE' within validity window.
 */
export async function getActiveSponsoredProductSlots(params: {
  gymId: string;
  city?: string | null;
  limit?: number;
}): Promise<Array<{
  campaignId: string;
  productId: string;
  sellerId: string;
  billingModel: string;
  unitRateMinor: number;
}>> {
  try {
    const flags = await getEffectiveFeatureFlags(params.gymId);
    if (!flags.allowSponsoredAds && !flags.phaseP3Enabled) {
      return [];
    }
    const centralDb = getCentralDatabase();
    const campaigns = await centralDb
      .select()
      .from(centralSchema.marketplaceSponsoredCampaigns)
      .where(
        and(
          eq(centralSchema.marketplaceSponsoredCampaigns.status, 'ACTIVE'),
          sql`(${centralSchema.marketplaceSponsoredCampaigns.startsAt} IS NULL OR ${centralSchema.marketplaceSponsoredCampaigns.startsAt} <= NOW())`,
          sql`(${centralSchema.marketplaceSponsoredCampaigns.endsAt} IS NULL OR ${centralSchema.marketplaceSponsoredCampaigns.endsAt} >= NOW())`
        )
      )
      .limit(params.limit ?? 5);

    return campaigns
      .filter((c) => {
        if (c.billingModel === 'CPC' && c.spentMinor + c.unitRateMinor > c.budgetMinor) {
          return false;
        }
        const gymMatch =
          !c.targetGymIdsJson?.length || c.targetGymIdsJson.includes(params.gymId);
        const cityMatch =
          !c.targetCitiesJson?.length ||
          (params.city ? c.targetCitiesJson.some((ct) => ct.toLowerCase() === params.city!.toLowerCase()) : false);
        return gymMatch || cityMatch;
      })
      .map((c) => ({
        campaignId: c.id,
        productId: c.productId,
        sellerId: c.sellerId,
        billingModel: c.billingModel,
        unitRateMinor: c.unitRateMinor,
      }));
  } catch {
    return [];
  }
}

export async function recordSponsoredAdEvent(params: {
  campaignId: string;
  eventType: 'IMPRESSION' | 'CLICK' | 'CONVERSION';
}): Promise<{ chargedMinor: number }> {
  try {
    const centralDb = getCentralDatabase();
    const [campaign] = await centralDb
      .select()
      .from(centralSchema.marketplaceSponsoredCampaigns)
      .where(eq(centralSchema.marketplaceSponsoredCampaigns.id, params.campaignId))
      .limit(1);

    if (!campaign || campaign.status !== 'ACTIVE') return { chargedMinor: 0 };

    if (params.eventType === 'IMPRESSION') {
      await centralDb
        .update(centralSchema.marketplaceSponsoredCampaigns)
        .set({
          impressionsCount: sql`${centralSchema.marketplaceSponsoredCampaigns.impressionsCount} + 1`,
          updatedAt: new Date(),
        })
        .where(eq(centralSchema.marketplaceSponsoredCampaigns.id, campaign.id));
      return { chargedMinor: 0 };
    }

    if (params.eventType === 'CLICK') {
      const charge = campaign.billingModel === 'CPC' ? campaign.unitRateMinor : 0;
      await centralDb
        .update(centralSchema.marketplaceSponsoredCampaigns)
        .set({
          clicksCount: sql`${centralSchema.marketplaceSponsoredCampaigns.clicksCount} + 1`,
          spentMinor: sql`${centralSchema.marketplaceSponsoredCampaigns.spentMinor} + ${charge}`,
          updatedAt: new Date(),
        })
        .where(eq(centralSchema.marketplaceSponsoredCampaigns.id, campaign.id));
      return { chargedMinor: charge };
    }

    await centralDb
      .update(centralSchema.marketplaceSponsoredCampaigns)
      .set({
        conversionsCount: sql`${centralSchema.marketplaceSponsoredCampaigns.conversionsCount} + 1`,
        updatedAt: new Date(),
      })
      .where(eq(centralSchema.marketplaceSponsoredCampaigns.id, campaign.id));
    return { chargedMinor: 0 };
  } catch {
    return { chargedMinor: 0 };
  }
}
