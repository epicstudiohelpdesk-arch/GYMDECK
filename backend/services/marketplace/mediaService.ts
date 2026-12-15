/**
 * GymDeck Marketplace — Native Media & Private KYC Document Storage Service
 *
 * - Validates MIME types & magic bytes server-side (never trusts filename extensions alone)
 * - Logically separates public product images from private KYC documents
 * - Issues short-lived HMAC-SHA256 signed access URLs for private KYC documents
 * - Supports idempotent upload initialization, completion, and safe cleanup
 */

import * as crypto from 'crypto';
import * as fs from 'fs';
import * as path from 'path';
import { and, eq } from 'drizzle-orm';
import { db } from '../../shared/database';
import {
  marketplaceMediaAssets,
  marketplaceSellerKyc,
} from '../../shared/database/schema';
import { AppError } from '../../shared/errors';
import { config } from '../../shared/config';
import { constantTimeCompare } from '../../shared/security/crypto';

export type MediaCategory = 'PRODUCT_IMAGE' | 'KYC_DOCUMENT';

export const MARKETPLACE_MEDIA_LIMITS = {
  PRODUCT_IMAGE: {
    maxCountPerProduct: 6,
    maxBytes: 5 * 1024 * 1024, // 5 MB
    allowedMimes: ['image/jpeg', 'image/png', 'image/webp'] as const,
  },
  KYC_DOCUMENT: {
    maxBytes: 10 * 1024 * 1024, // 10 MB
    allowedMimes: ['image/jpeg', 'image/png', 'application/pdf'] as const,
  },
} as const;

const STORAGE_ROOT = path.resolve(process.cwd(), '.storage', 'marketplace');

function ensureDir(dirPath: string): void {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
}

export const IMAGE_OPTIMIZATION = {
  maxDimension: 1600,
  jpegQuality: 82,
  webpQuality: 82,
} as const;

function loadSharp(): any | null {
  try {
    // Optional at runtime: falls back to raw bytes if the native binary is absent.
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    return require('sharp');
  } catch {
    return null;
  }
}

/**
 * Downscale + re-encode raster images before they are persisted, so storage and
 * bandwidth stay predictable. Alpha (logos, cut-outs) is kept via WebP; opaque
 * photos become JPEG. PDFs, non-images, and any optimizer failure pass through
 * unchanged — optimization must never block a valid upload.
 */
export async function optimizeImageBuffer(
  buffer: Buffer,
  declaredMime: string
): Promise<{ buffer: Buffer; mimeType: string }> {
  const sharp = loadSharp();
  if (!sharp || !declaredMime.startsWith('image/')) {
    return { buffer, mimeType: declaredMime };
  }
  try {
    const probe = sharp(buffer, { failOn: 'none' }).rotate();
    const meta = await probe.metadata();
    const resized = probe.resize({
      width: IMAGE_OPTIMIZATION.maxDimension,
      height: IMAGE_OPTIMIZATION.maxDimension,
      fit: 'inside',
      withoutEnlargement: true,
    });
    const hasAlpha = Boolean(meta.hasAlpha);
    const encoded: Buffer = hasAlpha
      ? await resized.webp({ quality: IMAGE_OPTIMIZATION.webpQuality }).toBuffer()
      : await resized.jpeg({ quality: IMAGE_OPTIMIZATION.jpegQuality, mozjpeg: true }).toBuffer();
    if (encoded.length === 0 || encoded.length >= buffer.length) {
      return { buffer, mimeType: declaredMime };
    }
    return { buffer: encoded, mimeType: hasAlpha ? 'image/webp' : 'image/jpeg' };
  } catch {
    return { buffer, mimeType: declaredMime };
  }
}

function extForMime(mimeType: string): string {
  switch (mimeType) {
    case 'image/jpeg':
      return 'jpg';
    case 'image/png':
      return 'png';
    case 'image/webp':
      return 'webp';
    case 'application/pdf':
      return 'pdf';
    default:
      return 'bin';
  }
}

/**
 * Server-side magic-bytes verification — prevents spoofed extensions/MIME headers.
 */
export function verifyFileMagicBytes(buf: Buffer, expectedMime: string): boolean {
  if (!buf || buf.length < 4) return false;
  if (expectedMime === 'image/jpeg') {
    return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  }
  if (expectedMime === 'image/png') {
    return (
      buf.length >= 8 &&
      buf[0] === 0x89 &&
      buf[1] === 0x50 &&
      buf[2] === 0x4e &&
      buf[3] === 0x47 &&
      buf[4] === 0x0d &&
      buf[5] === 0x0a &&
      buf[6] === 0x1a &&
      buf[7] === 0x0a
    );
  }
  if (expectedMime === 'image/webp') {
    return (
      buf.length >= 12 &&
      buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buf.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  if (expectedMime === 'application/pdf') {
    return buf.subarray(0, 5).toString('ascii') === '%PDF-';
  }
  return false;
}

function getSigningSecret(): string {
  return process.env.STORAGE_SECRET_KEY || config.JWT_SECRET;
}

function signPrivateAssetUrl(assetId: string, ttlSeconds: number = 300): string {
  const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
  const sig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(`${assetId}:${exp}`)
    .digest('hex');
  return `/v1/media/marketplace/private/${assetId}?exp=${exp}&sig=${sig}`;
}

export function verifyPrivateAssetSignature(assetId: string, expRaw: string, sig: string): void {
  const exp = Number(expRaw);
  if (!Number.isInteger(exp) || exp < Math.floor(Date.now() / 1000)) {
    throw AppError.unauthorized('Signed media URL has expired.');
  }
  const expected = crypto
    .createHmac('sha256', getSigningSecret())
    .update(`${assetId}:${exp}`)
    .digest('hex');
  if (!sig || !constantTimeCompare(sig, expected)) {
    throw AppError.forbidden('Invalid signed media URL signature.');
  }
}

export class MarketplaceMediaService {
  async initUpload(params: {
    sellerId: string;
    category: MediaCategory;
    originalName: string;
    mimeType: string;
    fileSizeBytes: number;
    idempotencyKey?: string;
  }) {
    const limits = MARKETPLACE_MEDIA_LIMITS[params.category];
    if (!(limits.allowedMimes as readonly string[]).includes(params.mimeType)) {
      throw AppError.validation(
        `Unsupported MIME type '${params.mimeType}' for ${params.category}. Allowed: ${limits.allowedMimes.join(', ')}`
      );
    }
    if (!Number.isInteger(params.fileSizeBytes) || params.fileSizeBytes <= 0) {
      throw AppError.validation('fileSizeBytes must be a positive integer.');
    }
    if (params.fileSizeBytes > limits.maxBytes) {
      throw AppError.validation(
        `File exceeds maximum allowed size (${Math.round(limits.maxBytes / (1024 * 1024))} MB).`
      );
    }

    if (params.idempotencyKey) {
      const [existing] = await db
        .select()
        .from(marketplaceMediaAssets)
        .where(
          and(
            eq(marketplaceMediaAssets.sellerId, params.sellerId),
            eq(marketplaceMediaAssets.idempotencyKey, params.idempotencyKey)
          )
        )
        .limit(1);
      if (existing) {
        return {
          assetId: existing.id,
          uploadUrl: `/v1/owner/shop/media/${existing.id}/upload`,
          status: existing.status,
          publicUrl:
            existing.category === 'PRODUCT_IMAGE' && existing.status !== 'INITIATED'
              ? `/v1/media/marketplace/public/${existing.id}`
              : null,
        };
      }
    }

    const assetId = crypto.randomUUID();
    const folder = params.category === 'PRODUCT_IMAGE' ? 'products' : 'kyc';
    const ext = extForMime(params.mimeType);
    const storageKey = `${folder}/${params.sellerId}/${assetId}.${ext}`;
    const safeOriginalName = path.basename(params.originalName || `upload.${ext}`).slice(0, 200);

    await db.insert(marketplaceMediaAssets).values({
      id: assetId,
      sellerId: params.sellerId,
      category: params.category,
      storageKey,
      originalName: safeOriginalName,
      mimeType: params.mimeType,
      fileSizeBytes: params.fileSizeBytes,
      status: 'INITIATED',
      idempotencyKey: params.idempotencyKey || null,
    });

    return {
      assetId,
      uploadUrl: `/v1/owner/shop/media/${assetId}/upload`,
      status: 'INITIATED',
      publicUrl: null,
    };
  }

  async uploadBinary(params: { sellerId: string; assetId: string; buffer: Buffer }) {
    const [asset] = await db
      .select()
      .from(marketplaceMediaAssets)
      .where(
        and(
          eq(marketplaceMediaAssets.id, params.assetId),
          eq(marketplaceMediaAssets.sellerId, params.sellerId)
        )
      )
      .limit(1);

    if (!asset) throw AppError.notFound('Media upload session not found.');
    if (asset.status === 'DELETED') {
      throw AppError.conflict('Media asset was deleted.');
    }

    const limits = MARKETPLACE_MEDIA_LIMITS[asset.category as MediaCategory];
    if (!params.buffer || params.buffer.length === 0) {
      throw AppError.validation('Empty file payload.');
    }
    if (params.buffer.length > limits.maxBytes) {
      throw AppError.validation('Uploaded file exceeds maximum allowed size.');
    }
    if (!verifyFileMagicBytes(params.buffer, asset.mimeType)) {
      await db
        .update(marketplaceMediaAssets)
        .set({ status: 'FAILED' })
        .where(eq(marketplaceMediaAssets.id, asset.id));
      throw AppError.validation(
        `File content does not match declared MIME type (${asset.mimeType}).`
      );
    }

    // KYC documents keep their original bytes for evidentiary fidelity.
    const optimized =
      asset.category === 'PRODUCT_IMAGE'
        ? await optimizeImageBuffer(params.buffer, asset.mimeType)
        : { buffer: params.buffer, mimeType: asset.mimeType };
    const finalMime = optimized.mimeType;
    const sha256 = crypto.createHash('sha256').update(optimized.buffer).digest('hex');
    const storageKey =
      finalMime === asset.mimeType
        ? asset.storageKey
        : `${path.posix.dirname(asset.storageKey)}/${asset.id}.${extForMime(finalMime)}`;
    const diskPath = path.join(STORAGE_ROOT, storageKey);
    ensureDir(path.dirname(diskPath));
    fs.writeFileSync(diskPath, optimized.buffer);

    await db
      .update(marketplaceMediaAssets)
      .set({
        status: 'UPLOADED',
        mimeType: finalMime,
        storageKey,
        fileSizeBytes: optimized.buffer.length,
        sha256,
        completedAt: new Date(),
      })
      .where(eq(marketplaceMediaAssets.id, asset.id));

    return {
      assetId: asset.id,
      category: asset.category,
      mimeType: finalMime,
      fileSizeBytes: optimized.buffer.length,
      sha256,
      status: 'UPLOADED',
      // Public URL only for PRODUCT_IMAGE; KYC remains strictly private (asset:// reference)
      publicUrl:
        asset.category === 'PRODUCT_IMAGE' ? `/v1/media/marketplace/public/${asset.id}` : null,
      privateRef: asset.category === 'KYC_DOCUMENT' ? `asset://${asset.id}` : null,
    };
  }

  async getSignedKycUrlForSeller(sellerId: string, assetId: string) {
    const [asset] = await db
      .select()
      .from(marketplaceMediaAssets)
      .where(
        and(
          eq(marketplaceMediaAssets.id, assetId),
          eq(marketplaceMediaAssets.sellerId, sellerId),
          eq(marketplaceMediaAssets.category, 'KYC_DOCUMENT')
        )
      )
      .limit(1);

    if (!asset || asset.status === 'DELETED') {
      throw AppError.notFound('KYC document not found.');
    }

    return {
      assetId: asset.id,
      signedUrl: signPrivateAssetUrl(asset.id, 300),
      expiresInSeconds: 300,
    };
  }

  async getSignedKycUrlForAdmin(kycDocId: string) {
    const [kyc] = await db
      .select()
      .from(marketplaceSellerKyc)
      .where(eq(marketplaceSellerKyc.id, kycDocId))
      .limit(1);
    if (!kyc) throw AppError.notFound('KYC document record not found.');

    if (kyc.fileUrl.startsWith('asset://')) {
      const assetId = kyc.fileUrl.slice('asset://'.length);
      return {
        kycDocId: kyc.id,
        signedUrl: signPrivateAssetUrl(assetId, 300),
        expiresInSeconds: 300,
      };
    }

    return {
      kycDocId: kyc.id,
      signedUrl: kyc.fileUrl,
      expiresInSeconds: 300,
    };
  }

  async readPublicProductImage(assetId: string) {
    const [asset] = await db
      .select()
      .from(marketplaceMediaAssets)
      .where(
        and(
          eq(marketplaceMediaAssets.id, assetId),
          eq(marketplaceMediaAssets.category, 'PRODUCT_IMAGE')
        )
      )
      .limit(1);

    if (!asset || asset.status === 'DELETED' || asset.status === 'INITIATED') {
      throw AppError.notFound('Product image not found.');
    }

    const diskPath = path.join(STORAGE_ROOT, asset.storageKey);
    if (!fs.existsSync(diskPath)) {
      throw AppError.notFound('Image file not found on storage.');
    }

    return {
      buffer: fs.readFileSync(diskPath),
      mimeType: asset.mimeType,
      sha256: asset.sha256,
    };
  }

  async readPrivateKycDocument(assetId: string, exp: string, sig: string) {
    verifyPrivateAssetSignature(assetId, exp, sig);

    const [asset] = await db
      .select()
      .from(marketplaceMediaAssets)
      .where(
        and(
          eq(marketplaceMediaAssets.id, assetId),
          eq(marketplaceMediaAssets.category, 'KYC_DOCUMENT')
        )
      )
      .limit(1);

    if (!asset || asset.status === 'DELETED' || asset.status === 'INITIATED') {
      throw AppError.notFound('KYC document not found.');
    }

    const diskPath = path.join(STORAGE_ROOT, asset.storageKey);
    if (!fs.existsSync(diskPath)) {
      throw AppError.notFound('KYC file not found on storage.');
    }

    return {
      buffer: fs.readFileSync(diskPath),
      mimeType: asset.mimeType,
      originalName: asset.originalName,
    };
  }

  async deleteMediaAsset(sellerId: string, assetId: string) {
    const [asset] = await db
      .select()
      .from(marketplaceMediaAssets)
      .where(
        and(
          eq(marketplaceMediaAssets.id, assetId),
          eq(marketplaceMediaAssets.sellerId, sellerId)
        )
      )
      .limit(1);
    if (!asset) throw AppError.notFound('Media asset not found.');

    const diskPath = path.join(STORAGE_ROOT, asset.storageKey);
    if (fs.existsSync(diskPath)) {
      fs.unlinkSync(diskPath);
    }

    await db
      .update(marketplaceMediaAssets)
      .set({ status: 'DELETED' })
      .where(eq(marketplaceMediaAssets.id, asset.id));

    return { assetId: asset.id, status: 'DELETED' };
  }
}

export const marketplaceMediaService = new MarketplaceMediaService();
