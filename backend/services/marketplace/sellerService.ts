/**
 * GymDeck Marketplace — Seller Onboarding & KYC Service
 */

import * as fs from 'fs';
import * as path from 'path';
import { and, desc, eq, inArray, notInArray, sql } from 'drizzle-orm';
import { db } from '../../shared/database';
import {
  gyms,
  marketplaceLedgerEntries,
  marketplaceMediaAssets,
  marketplaceModerationLogs,
  marketplaceOrders,
  marketplacePayouts,
  marketplaceProducts,
  marketplaceSellerAccounts,
  marketplaceSellerKyc,
  marketplaceSellers,
} from '../../shared/database/schema';
import { AppError } from '../../shared/errors';
import { encryptField, decryptField, last4 } from '../../shared/security/fieldEncryption';
import {
  FSSAI_RE,
  GSTIN_RE,
  IFSC_RE,
  PAN_RE,
  SellerStatus,
  UPI_VPA_RE,
  maskUpiVpa,
} from './types';
import { emitMarketplaceNotification } from './notificationHelper';
import {
  invalidateMarketplaceCatalogCaches,
  marketplaceRealtimeHub,
} from './cacheAndEvents';

export interface ApplySellerInput {
  sellerType?: 'GYM_OWNER' | 'EXTERNAL_SUPPLIER';
  gymId?: string | null;
  ownerUserId?: string | null;
  businessName: string;
  displayName: string;
  pan: string;
  gstin?: string | null;
  fssaiNumber?: string | null;
  payoutUpiVpa?: string | null;
  payoutBankAccount?: string | null;
  payoutBankIfsc?: string | null;
  payoutBankBeneficiary?: string | null;
  city?: string | null;
  state?: string | null;
  pincode?: string | null;
  businessType?: string | null;
  ownerName?: string | null;
  businessEmail?: string | null;
  registeredMobile?: string | null;
  categories?: string[];
  storeLogoUrl?: string | null;
  storeBannerUrl?: string | null;
  storeDescription?: string | null;
  storeContactNumber?: string | null;
  supportEmail?: string | null;
  operatingHours?: string | null;
  country?: string | null;
  addressLine?: string | null;
  landmark?: string | null;
  fulfilmentPrefs?: Record<string, unknown>;
  signature?: {
    mode: 'draw' | 'create';
    typedName?: string;
    paths?: string[];
    signedAt?: string;
  } | null;
  agreementsAccepted?: boolean;
}

const ALLOWED_KYC_DOC_TYPES = [
  'PAN',
  'GST_CERT',
  'FSSAI_LICENSE',
  'CANCELLED_CHEQUE',
  'ADDRESS_PROOF',
] as const;

export function toSellerDto(
  row: typeof marketplaceSellers.$inferSelect,
  kycDocs: Array<typeof marketplaceSellerKyc.$inferSelect> = []
) {
  return {
    id: row.id,
    sellerType: row.sellerType,
    gymId: row.gymId,
    ownerUserId: row.ownerUserId,
    businessName: row.businessName,
    displayName: row.displayName,
    panMasked: row.panLast4 ? `XXXXXX${row.panLast4}` : null,
    gstin: row.gstin,
    fssaiNumber: row.fssaiNumber,
    payoutUpiVpaMasked: row.payoutUpiVpaMasked,
    payoutBankAccountLast4: row.payoutBankAccountLast4,
    payoutBankIfsc: row.payoutBankIfsc,
    payoutBankBeneficiary: row.payoutBankBeneficiary,
    status: row.status as SellerStatus,
    verifiedBadge: row.verifiedBadge,
    commissionBpsOverride: row.commissionBpsOverride,
    rejectionReason: row.rejectionReason,
    suspensionReason: row.suspensionReason,
    approvedAt: row.approvedAt,
    city: row.city,
    state: row.state,
    pincode: row.pincode,
    businessType: row.businessType,
    ownerName: row.ownerName,
    businessEmail: row.businessEmail,
    registeredMobile: row.registeredMobile,
    categories: Array.isArray(row.categoriesJson) ? row.categoriesJson : [],
    storeLogoUrl: row.storeLogoUrl,
    storeBannerUrl: row.storeBannerUrl,
    storeDescription: row.storeDescription,
    storeContactNumber: row.storeContactNumber,
    supportEmail: row.supportEmail,
    operatingHours: row.operatingHours,
    country: row.country,
    addressLine: row.addressLine,
    landmark: row.landmark,
    fulfilmentPrefs: row.fulfilmentPrefsJson || {},
    signature: row.signatureJson || null,
    agreementsAcceptedAt: row.agreementsAcceptedAt,
    kycDocuments: kycDocs.map((d) => ({
      id: d.id,
      docType: d.docType,
      fileUrl: d.fileUrl,
      mimeType: d.mimeType,
      verifiedStatus: d.verifiedStatus,
      reviewNotes: d.reviewNotes,
      createdAt: d.createdAt,
    })),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export class MarketplaceSellerService {
  /**
   * Retrieve current seller profile and KYC documents for a gym owner (or return null if not onboarded).
   */
  async getSellerForGym(gymId: string) {
    const [seller] = await db
      .select()
      .from(marketplaceSellers)
      .where(and(eq(marketplaceSellers.gymId, gymId), eq(marketplaceSellers.sellerType, 'GYM_OWNER')))
      .limit(1);

    if (!seller) return null;
    const docs = await db
      .select()
      .from(marketplaceSellerKyc)
      .where(eq(marketplaceSellerKyc.sellerId, seller.id))
      .orderBy(desc(marketplaceSellerKyc.createdAt));
    return toSellerDto(seller, docs);
  }

  /**
   * Ensure a seller onboarding row exists for this gym so Store Logo / Banner / KYC media
   * can be uploaded during Step 1 before the full onboarding form is submitted.
   */
  async getOrCreateDraftSellerForGym(gymId: string, ownerUserId?: string | null): Promise<string> {
    const [existing] = await db
      .select({ id: marketplaceSellers.id })
      .from(marketplaceSellers)
      .where(and(eq(marketplaceSellers.gymId, gymId), eq(marketplaceSellers.sellerType, 'GYM_OWNER')))
      .limit(1);
    if (existing) return existing.id;

    const [gym] = await db
      .select({ name: gyms.name })
      .from(gyms)
      .where(eq(gyms.id, gymId))
      .limit(1);

    const fallbackName = gym?.name?.trim() || 'GymDeck Store';
    const [created] = await db
      .insert(marketplaceSellers)
      .values({
        sellerType: 'GYM_OWNER',
        gymId,
        ownerUserId: ownerUserId ?? null,
        businessName: fallbackName,
        displayName: fallbackName,
        status: 'APPLIED',
        verifiedBadge: true,
      })
      .returning({ id: marketplaceSellers.id });
    return created!.id;
  }

  async getSellerById(sellerId: string) {
    const [seller] = await db
      .select()
      .from(marketplaceSellers)
      .where(eq(marketplaceSellers.id, sellerId))
      .limit(1);
    if (!seller) throw AppError.notFound('Seller profile not found.');

    const docs = await db
      .select()
      .from(marketplaceSellerKyc)
      .where(eq(marketplaceSellerKyc.sellerId, seller.id))
      .orderBy(desc(marketplaceSellerKyc.createdAt));

    return toSellerDto(seller, docs);
  }

  /**
   * Decrypt payout destination only for Admin Settlement Desk (never exposed to buyers).
   */
  async getDecryptedPayoutDestination(sellerId: string) {
    const [seller] = await db
      .select()
      .from(marketplaceSellers)
      .where(eq(marketplaceSellers.id, sellerId))
      .limit(1);
    if (!seller) throw AppError.notFound('Seller not found.');

    return {
      sellerId: seller.id,
      displayName: seller.displayName,
      upiVpa: decryptField(seller.payoutUpiVpaEnc),
      bankAccountNumber: decryptField(seller.payoutBankAccountEnc),
      bankIfsc: seller.payoutBankIfsc,
      bankBeneficiary: seller.payoutBankBeneficiary,
    };
  }

  /**
   * Create or update Seller Onboarding application ("Become a Seller").
   * GSTIN is optional; payout must include UPI VPA or Bank Account + IFSC.
   */
  async applyOrUpdateSeller(input: ApplySellerInput) {
    const sellerType = input.sellerType || 'GYM_OWNER';
    const pan = input.pan.trim().toUpperCase();
    if (!PAN_RE.test(pan)) {
      throw AppError.validation('Invalid PAN format. Expected 10-character alphanumeric PAN.');
    }

    const gstin = input.gstin ? input.gstin.trim().toUpperCase() : null;
    if (gstin && !GSTIN_RE.test(gstin)) {
      throw AppError.validation('Invalid GSTIN format.');
    }

    const fssai = input.fssaiNumber ? input.fssaiNumber.trim() : null;
    if (fssai && !FSSAI_RE.test(fssai)) {
      throw AppError.validation('FSSAI license number must be 14 digits.');
    }

    const upiVpa = input.payoutUpiVpa ? input.payoutUpiVpa.trim() : null;
    if (upiVpa && !UPI_VPA_RE.test(upiVpa)) {
      throw AppError.validation('Invalid seller UPI VPA format.');
    }

    const bankAcc = input.payoutBankAccount ? input.payoutBankAccount.trim() : null;
    const bankIfsc = input.payoutBankIfsc ? input.payoutBankIfsc.trim().toUpperCase() : null;
    if (bankAcc && (!bankIfsc || !IFSC_RE.test(bankIfsc))) {
      throw AppError.validation('Valid 11-character IFSC code is required with bank account.');
    }

    let existing: typeof marketplaceSellers.$inferSelect | undefined;
    if (sellerType === 'GYM_OWNER' && input.gymId) {
      const rows = await db
        .select()
        .from(marketplaceSellers)
        .where(
          and(
            eq(marketplaceSellers.gymId, input.gymId),
            eq(marketplaceSellers.sellerType, 'GYM_OWNER')
          )
        )
        .limit(1);
      existing = rows[0];
    }

    const hasPayoutDestination = Boolean(
      upiVpa ||
        bankAcc ||
        existing?.payoutUpiVpaEnc ||
        existing?.payoutBankAccountEnc
    );

    const values = {
      sellerType,
      gymId: input.gymId ?? null,
      ownerUserId: input.ownerUserId ?? null,
      businessName: input.businessName.trim(),
      displayName: input.displayName.trim(),
      panEnc: encryptField(pan),
      panLast4: last4(pan),
      gstin: gstin !== null ? gstin : existing?.gstin ?? null,
      fssaiNumber: fssai !== null ? fssai : existing?.fssaiNumber ?? null,
      payoutUpiVpaEnc: upiVpa ? encryptField(upiVpa) : existing?.payoutUpiVpaEnc ?? null,
      payoutUpiVpaMasked: upiVpa ? maskUpiVpa(upiVpa) : existing?.payoutUpiVpaMasked ?? null,
      payoutBankAccountEnc: bankAcc ? encryptField(bankAcc) : existing?.payoutBankAccountEnc ?? null,
      payoutBankAccountLast4: bankAcc ? last4(bankAcc) : existing?.payoutBankAccountLast4 ?? null,
      payoutBankIfsc: bankIfsc || existing?.payoutBankIfsc || null,
      payoutBankBeneficiary:
        input.payoutBankBeneficiary?.trim() ||
        existing?.payoutBankBeneficiary ||
        input.businessName.trim(),
      city: input.city !== undefined ? input.city?.trim() || null : existing?.city ?? null,
      state: input.state !== undefined ? input.state?.trim() || null : existing?.state ?? null,
      pincode: input.pincode !== undefined ? input.pincode?.trim() || null : existing?.pincode ?? null,
      businessType:
        input.businessType !== undefined
          ? input.businessType?.trim() || null
          : existing?.businessType ?? null,
      ownerName:
        input.ownerName !== undefined
          ? input.ownerName?.trim() || null
          : existing?.ownerName ?? null,
      businessEmail:
        input.businessEmail !== undefined
          ? input.businessEmail?.trim() || null
          : existing?.businessEmail ?? null,
      registeredMobile:
        input.registeredMobile !== undefined
          ? input.registeredMobile?.trim() || null
          : existing?.registeredMobile ?? null,
      categoriesJson:
        input.categories !== undefined ? input.categories : existing?.categoriesJson ?? [],
      storeLogoUrl:
        input.storeLogoUrl !== undefined
          ? input.storeLogoUrl || null
          : existing?.storeLogoUrl ?? null,
      storeBannerUrl:
        input.storeBannerUrl !== undefined
          ? input.storeBannerUrl || null
          : existing?.storeBannerUrl ?? null,
      storeDescription:
        input.storeDescription !== undefined
          ? input.storeDescription?.trim() || null
          : existing?.storeDescription ?? null,
      storeContactNumber:
        input.storeContactNumber !== undefined
          ? input.storeContactNumber?.trim() || null
          : existing?.storeContactNumber ?? null,
      supportEmail:
        input.supportEmail !== undefined
          ? input.supportEmail?.trim() || null
          : existing?.supportEmail ?? null,
      operatingHours:
        input.operatingHours !== undefined
          ? input.operatingHours?.trim() || null
          : existing?.operatingHours ?? null,
      country:
        input.country !== undefined
          ? input.country?.trim() || 'India'
          : existing?.country || 'India',
      addressLine:
        input.addressLine !== undefined
          ? input.addressLine?.trim() || null
          : existing?.addressLine ?? null,
      landmark:
        input.landmark !== undefined
          ? input.landmark?.trim() || null
          : existing?.landmark ?? null,
      fulfilmentPrefsJson:
        input.fulfilmentPrefs !== undefined
          ? input.fulfilmentPrefs
          : existing?.fulfilmentPrefsJson ?? {},
      signatureJson:
        input.signature !== undefined
          ? input.signature
          : existing?.signatureJson ?? null,
      agreementsAcceptedAt: input.agreementsAccepted
        ? new Date()
        : existing?.agreementsAcceptedAt ?? null,
      updatedAt: new Date(),
    };

    if (existing) {
      if (existing.status === 'SUSPENDED') {
        throw AppError.forbidden('Suspended seller accounts cannot self-modify until restored by Central Admin.');
      }
      const nextStatus =
        existing.status === 'REJECTED' || (existing.status === 'APPLIED' && hasPayoutDestination)
          ? 'KYC_PENDING'
          : existing.status;
      const [updated] = await db
        .update(marketplaceSellers)
        .set({ ...values, status: nextStatus, rejectionReason: null })
        .where(eq(marketplaceSellers.id, existing.id))
        .returning();
      const dto = await this.getSellerById(updated!.id);
      marketplaceRealtimeHub.publish({
        type: 'seller.applied',
        gymId: updated!.gymId,
        sellerId: updated!.id,
        status: updated!.status,
      });
      return dto;
    }

    const [created] = await db
      .insert(marketplaceSellers)
      .values({
        ...values,
        status: hasPayoutDestination ? 'KYC_PENDING' : 'APPLIED',
        verifiedBadge: sellerType === 'GYM_OWNER',
      })
      .returning();

    const dto = await this.getSellerById(created!.id);
    marketplaceRealtimeHub.publish({
      type: 'seller.applied',
      gymId: created!.gymId,
      sellerId: created!.id,
      status: created!.status,
    });
    return dto;
  }

  /**
   * Register a KYC document metadata record for the seller.
   */
  async addKycDocument(params: {
    sellerId: string;
    docType: string;
    fileUrl: string;
    mimeType?: string;
    fileHashSha256?: string;
  }) {
    const docType = params.docType.toUpperCase();
    if (!ALLOWED_KYC_DOC_TYPES.includes(docType as any)) {
      throw AppError.validation(`Unsupported KYC document type: ${docType}`);
    }
    const [seller] = await db
      .select()
      .from(marketplaceSellers)
      .where(eq(marketplaceSellers.id, params.sellerId))
      .limit(1);
    if (!seller) throw AppError.notFound('Seller profile not found.');

    const [doc] = await db
      .insert(marketplaceSellerKyc)
      .values({
        sellerId: seller.id,
        docType,
        fileUrl: params.fileUrl.trim(),
        mimeType: params.mimeType || 'application/pdf',
        fileHashSha256: params.fileHashSha256 || null,
        verifiedStatus: 'PENDING',
      })
      .returning();

    if (seller.status === 'APPLIED') {
      await db
        .update(marketplaceSellers)
        .set({ status: 'KYC_PENDING', updatedAt: new Date() })
        .where(eq(marketplaceSellers.id, seller.id));
    }

    return doc;
  }

  /**
   * Submit seller onboarding application to Central Admin review queue.
   */
  async submitForReview(sellerId: string) {
    const [seller] = await db
      .select()
      .from(marketplaceSellers)
      .where(eq(marketplaceSellers.id, sellerId))
      .limit(1);
    if (!seller) throw AppError.notFound('Seller profile not found.');
    if (!['APPLIED', 'KYC_PENDING', 'REJECTED'].includes(seller.status)) {
      throw AppError.conflict(`Seller in status '${seller.status}' cannot be submitted for review.`);
    }
    if (!seller.payoutUpiVpaEnc && !seller.payoutBankAccountEnc) {
      throw AppError.validation('Save your GymDeck Vault settlement details before submitting.');
    }

    const docs = await db
      .select()
      .from(marketplaceSellerKyc)
      .where(eq(marketplaceSellerKyc.sellerId, seller.id));
    if (docs.length === 0) {
      throw AppError.validation('Upload at least one KYC document (e.g., PAN card) before submitting.');
    }

    const [updated] = await db
      .update(marketplaceSellers)
      .set({ status: 'UNDER_REVIEW', updatedAt: new Date() })
      .where(eq(marketplaceSellers.id, seller.id))
      .returning();

    await db.insert(marketplaceModerationLogs).values({
      entityType: 'SELLER',
      entityId: seller.id,
      action: 'SUBMITTED_FOR_REVIEW',
      actorType: seller.sellerType === 'GYM_OWNER' ? 'OWNER' : 'SELLER',
    });

    const dto = await this.getSellerById(updated!.id);
    marketplaceRealtimeHub.publish({
      type: 'seller.submitted',
      gymId: updated!.gymId,
      sellerId: updated!.id,
      status: 'UNDER_REVIEW',
    });
    return dto;
  }

  /**
   * Central Admin review: Approve, Reject, or Suspend a seller.
   */
  async adminReviewSeller(params: {
    sellerId: string;
    adminId: string;
    action: 'APPROVE' | 'REJECT' | 'SUSPEND' | 'RESTORE';
    reason?: string;
    verifiedBadge?: boolean;
    commissionBpsOverride?: number | null;
  }) {
    const [seller] = await db
      .select()
      .from(marketplaceSellers)
      .where(eq(marketplaceSellers.id, params.sellerId))
      .limit(1);
    if (!seller) throw AppError.notFound('Seller not found.');

    let nextStatus: SellerStatus;
    if (params.action === 'APPROVE') {
      if (!['UNDER_REVIEW', 'KYC_PENDING', 'APPLIED', 'REJECTED'].includes(seller.status)) {
        throw AppError.conflict(`Cannot approve seller from status '${seller.status}'.`);
      }
      nextStatus = 'APPROVED';
    } else if (params.action === 'REJECT') {
      if (!params.reason?.trim()) throw AppError.validation('Rejection reason is required.');
      nextStatus = 'REJECTED';
    } else if (params.action === 'SUSPEND') {
      if (!params.reason?.trim()) throw AppError.validation('Suspension reason is required.');
      nextStatus = 'SUSPENDED';
    } else {
      if (seller.status !== 'SUSPENDED') {
        throw AppError.conflict('Only suspended sellers can be restored.');
      }
      nextStatus = 'APPROVED';
    }

    await db.transaction(async (tx) => {
      await tx
        .update(marketplaceSellers)
        .set({
          status: nextStatus,
          verifiedBadge:
            params.verifiedBadge !== undefined
              ? params.verifiedBadge
              : params.action === 'APPROVE'
                ? seller.sellerType === 'GYM_OWNER'
                : seller.verifiedBadge,
          commissionBpsOverride:
            params.commissionBpsOverride !== undefined
              ? params.commissionBpsOverride
              : seller.commissionBpsOverride,
          rejectionReason: params.action === 'REJECT' ? params.reason!.trim() : null,
          suspensionReason: params.action === 'SUSPEND' ? params.reason!.trim() : null,
          approvedAt: params.action === 'APPROVE' ? new Date() : seller.approvedAt,
          approvedByAdminId: params.action === 'APPROVE' ? params.adminId : seller.approvedByAdminId,
          updatedAt: new Date(),
        })
        .where(eq(marketplaceSellers.id, seller.id));

      if (params.action === 'APPROVE') {
        await tx
          .update(marketplaceSellerKyc)
          .set({
            verifiedStatus: 'VERIFIED',
            reviewedByAdminId: params.adminId,
            reviewedAt: new Date(),
          })
          .where(eq(marketplaceSellerKyc.sellerId, seller.id));
      } else if (params.action === 'REJECT') {
        await tx
          .update(marketplaceSellerKyc)
          .set({
            verifiedStatus: 'REJECTED',
            reviewNotes: params.reason!.trim(),
            reviewedByAdminId: params.adminId,
            reviewedAt: new Date(),
          })
          .where(eq(marketplaceSellerKyc.sellerId, seller.id));
      }

      await tx.insert(marketplaceModerationLogs).values({
        entityType: 'SELLER',
        entityId: seller.id,
        action: params.action,
        reason: params.reason || null,
        actorAdminId: params.adminId,
        actorType: 'ADMIN',
      });
    });

    await emitMarketplaceNotification({
      gymId: seller.gymId,
      recipientType: 'OWNER',
      recipientId: seller.ownerUserId,
      type: `MARKETPLACE_SELLER_${nextStatus}`,
      title:
        nextStatus === 'APPROVED'
          ? 'Marketplace Seller Application Approved'
          : `Marketplace Seller Status: ${nextStatus}`,
      body:
        nextStatus === 'APPROVED'
          ? `Your seller account "${seller.displayName}" is approved. You can now submit products to the Shop.`
          : params.reason || `Your seller status changed to ${nextStatus}.`,
      payload: { entityType: 'SELLER', entityId: seller.id, status: nextStatus },
      priority: 'HIGH',
    });

    invalidateMarketplaceCatalogCaches();
    marketplaceRealtimeHub.publish({
      type: 'seller.reviewed',
      gymId: seller.gymId,
      sellerId: seller.id,
      status: nextStatus,
      meta: { displayName: seller.displayName },
    });

    return this.getSellerById(seller.id);
  }

  async listSellersForAdmin(statusFilter?: string) {
    const query = db
      .select({
        seller: marketplaceSellers,
        gymName: gyms.name,
        gymCode: gyms.code,
      })
      .from(marketplaceSellers)
      .leftJoin(gyms, eq(marketplaceSellers.gymId, gyms.id))
      .orderBy(desc(marketplaceSellers.updatedAt));

    const rows = await query;
    const activeRows = rows.filter(
      (r) => !(r.seller.status === 'SUSPENDED' && r.seller.suspensionReason === 'DELETED_BY_OWNER')
    );
    const filtered = statusFilter ? activeRows.filter((r) => r.seller.status === statusFilter) : activeRows;
    const result = [];
    for (const r of filtered) {
      const docs = await db
        .select()
        .from(marketplaceSellerKyc)
        .where(eq(marketplaceSellerKyc.sellerId, r.seller.id));
      const panNumber = decryptField(r.seller.panEnc);
      const payoutUpiVpa = decryptField(r.seller.payoutUpiVpaEnc);
      const payoutBankAccountNumber = decryptField(r.seller.payoutBankAccountEnc);
      result.push({
        ...toSellerDto(r.seller, docs),
        panNumber: panNumber || r.seller.panLast4 || null,
        payoutUpiVpa: payoutUpiVpa || r.seller.payoutUpiVpaMasked || null,
        payoutBankAccountNumber:
          payoutBankAccountNumber ||
          (r.seller.payoutBankAccountLast4 ? `****${r.seller.payoutBankAccountLast4}` : null),
        gymName: r.gymName,
        gymCode: r.gymCode,
      });
    }
    return result;
  }

  /**
   * Delete (or archive-detach when historical settled/cancelled orders exist)
   * the gym owner's Seller account after verifying no active orders or pending payouts remain.
   */
  async deleteSellerForGym(gymId: string): Promise<{ deleted: boolean; mode: 'HARD_DELETED' | 'ARCHIVED' }> {
    const [seller] = await db
      .select()
      .from(marketplaceSellers)
      .where(and(eq(marketplaceSellers.gymId, gymId), eq(marketplaceSellers.sellerType, 'GYM_OWNER')))
      .limit(1);

    if (!seller) {
      throw AppError.notFound('Seller profile not found.');
    }

    const [activeOrder] = await db
      .select({ id: marketplaceOrders.id })
      .from(marketplaceOrders)
      .where(
        and(
          eq(marketplaceOrders.sellerId, seller.id),
          notInArray(marketplaceOrders.status, ['SETTLED', 'CANCELLED', 'REFUNDED'])
        )
      )
      .limit(1);

    if (activeOrder) {
      throw AppError.conflict(
        'Cannot delete seller account while there are active or in-progress orders. Complete or cancel all open orders first.'
      );
    }

    const [pendingPayout] = await db
      .select({ id: marketplacePayouts.id })
      .from(marketplacePayouts)
      .where(
        and(
          eq(marketplacePayouts.sellerId, seller.id),
          inArray(marketplacePayouts.status, ['HOLD_RETURN_WINDOW', 'ELIGIBLE'])
        )
      )
      .limit(1);

    if (pendingPayout) {
      throw AppError.conflict(
        'Cannot delete seller account while payouts are in hold or eligible for settlement.'
      );
    }

    const mediaAssets = await db
      .select({ storageKey: marketplaceMediaAssets.storageKey })
      .from(marketplaceMediaAssets)
      .where(eq(marketplaceMediaAssets.sellerId, seller.id));

    const storageRoot = path.resolve(process.cwd(), '.storage', 'marketplace');
    for (const asset of mediaAssets) {
      if (!asset.storageKey) continue;
      const diskPath = path.join(storageRoot, asset.storageKey);
      try {
        if (fs.existsSync(diskPath)) {
          fs.unlinkSync(diskPath);
        }
      } catch {
        // Ignore filesystem cleanup error so DB deletion still succeeds cleanly.
      }
    }

    const [orderRow] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(marketplaceOrders)
      .where(eq(marketplaceOrders.sellerId, seller.id));

    const [payoutRow] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(marketplacePayouts)
      .where(eq(marketplacePayouts.sellerId, seller.id));

    const [ledgerRow] = await db
      .select({ count: sql<number>`count(*)::int` })
      .from(marketplaceLedgerEntries)
      .where(eq(marketplaceLedgerEntries.sellerId, seller.id));

    const hasFinancialHistory =
      Number(orderRow?.count || 0) > 0 ||
      Number(payoutRow?.count || 0) > 0 ||
      Number(ledgerRow?.count || 0) > 0;

    if (!hasFinancialHistory) {
      await db.transaction(async (tx) => {
        await tx
          .delete(marketplaceModerationLogs)
          .where(
            and(
              eq(marketplaceModerationLogs.entityType, 'SELLER'),
              eq(marketplaceModerationLogs.entityId, seller.id)
            )
          );
        await tx.delete(marketplaceSellers).where(eq(marketplaceSellers.id, seller.id));
      });
      invalidateMarketplaceCatalogCaches();
      marketplaceRealtimeHub.publish({
        type: 'seller.reviewed',
        gymId: seller.gymId,
        sellerId: seller.id,
        status: 'DELETED',
      });
      return { deleted: true, mode: 'HARD_DELETED' };
    }

    await db.transaction(async (tx) => {
      await tx
        .update(marketplaceProducts)
        .set({ status: 'TAKEN_DOWN', moderationReason: 'Seller account deleted by owner', updatedAt: new Date() })
        .where(eq(marketplaceProducts.sellerId, seller.id));

      await tx.delete(marketplaceSellerKyc).where(eq(marketplaceSellerKyc.sellerId, seller.id));
      await tx.delete(marketplaceSellerAccounts).where(eq(marketplaceSellerAccounts.sellerId, seller.id));
      await tx.delete(marketplaceMediaAssets).where(eq(marketplaceMediaAssets.sellerId, seller.id));

      await tx
        .update(marketplaceSellers)
        .set({
          gymId: null,
          ownerUserId: null,
          status: 'SUSPENDED',
          suspensionReason: 'DELETED_BY_OWNER',
          verifiedBadge: false,
          panEnc: null,
          panLast4: null,
          payoutUpiVpaEnc: null,
          payoutUpiVpaMasked: null,
          payoutBankAccountEnc: null,
          payoutBankAccountLast4: null,
          payoutBankIfsc: null,
          payoutBankBeneficiary: null,
          storeLogoUrl: null,
          storeBannerUrl: null,
          signatureJson: null,
          updatedAt: new Date(),
        })
        .where(eq(marketplaceSellers.id, seller.id));

      await tx.insert(marketplaceModerationLogs).values({
        entityType: 'SELLER',
        entityId: seller.id,
        action: 'SELLER_ACCOUNT_DELETED',
        actorType: 'OWNER',
      });
    });

    invalidateMarketplaceCatalogCaches();
    marketplaceRealtimeHub.publish({
      type: 'seller.reviewed',
      gymId: seller.gymId,
      sellerId: seller.id,
      status: 'DELETED',
    });

    return { deleted: true, mode: 'ARCHIVED' };
  }
}

export const marketplaceSellerService = new MarketplaceSellerService();
