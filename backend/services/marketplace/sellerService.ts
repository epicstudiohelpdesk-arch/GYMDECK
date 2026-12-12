/**
 * GymDeck Marketplace — Seller Onboarding & KYC Service
 */

import { and, desc, eq } from 'drizzle-orm';
import { db } from '../../shared/database';
import {
  gyms,
  marketplaceModerationLogs,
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
    if (!upiVpa && !bankAcc) {
      throw AppError.validation(
        'Provide at least a Seller UPI VPA or Bank Account & IFSC for payouts.'
      );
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

    const values = {
      sellerType,
      gymId: input.gymId ?? null,
      ownerUserId: input.ownerUserId ?? null,
      businessName: input.businessName.trim(),
      displayName: input.displayName.trim(),
      panEnc: encryptField(pan),
      panLast4: last4(pan),
      gstin,
      fssaiNumber: fssai,
      payoutUpiVpaEnc: upiVpa ? encryptField(upiVpa) : null,
      payoutUpiVpaMasked: upiVpa ? maskUpiVpa(upiVpa) : null,
      payoutBankAccountEnc: bankAcc ? encryptField(bankAcc) : null,
      payoutBankAccountLast4: bankAcc ? last4(bankAcc) : null,
      payoutBankIfsc: bankIfsc,
      payoutBankBeneficiary: input.payoutBankBeneficiary?.trim() || input.businessName.trim(),
      city: input.city?.trim() || null,
      state: input.state?.trim() || null,
      pincode: input.pincode?.trim() || null,
      updatedAt: new Date(),
    };

    if (existing) {
      if (existing.status === 'SUSPENDED') {
        throw AppError.forbidden('Suspended seller accounts cannot self-modify until restored by Central Admin.');
      }
      const nextStatus = existing.status === 'REJECTED' ? 'KYC_PENDING' : existing.status;
      const [updated] = await db
        .update(marketplaceSellers)
        .set({ ...values, status: nextStatus, rejectionReason: null })
        .where(eq(marketplaceSellers.id, existing.id))
        .returning();
      return this.getSellerById(updated!.id);
    }

    const [created] = await db
      .insert(marketplaceSellers)
      .values({
        ...values,
        status: 'KYC_PENDING',
        verifiedBadge: sellerType === 'GYM_OWNER',
      })
      .returning();

    return this.getSellerById(created!.id);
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

    return this.getSellerById(updated!.id);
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
    const filtered = statusFilter ? rows.filter((r) => r.seller.status === statusFilter) : rows;
    const result = [];
    for (const r of filtered) {
      const docs = await db
        .select()
        .from(marketplaceSellerKyc)
        .where(eq(marketplaceSellerKyc.sellerId, r.seller.id));
      result.push({
        ...toSellerDto(r.seller, docs),
        gymName: r.gymName,
        gymCode: r.gymCode,
      });
    }
    return result;
  }
}

export const marketplaceSellerService = new MarketplaceSellerService();
