/**
 * GymDeck Owner Mobile — Native Media Picker & Upload Service
 *
 * Uses expo-image-picker (Camera & Gallery), expo-document-picker (KYC PDF/Image),
 * and expo-file-system binary upload with configurable limits, idempotency keys,
 * progress callbacks, and retry support.
 */

import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
// The legacy module still provides uploadAsync/getInfoAsync/readAsStringAsync;
// the root module in SDK 54+ only exposes the new File/Directory API and throws
// on the deprecated calls.
import * as FileSystem from 'expo-file-system/legacy';
import { Platform } from 'react-native';
import { Config } from '../../config';
import { SecureTokenStorage } from '../storage/SecureTokenStorage';
import { apiClient } from './client';
import { ApiResponse } from '../../types';

export const OWNER_MEDIA_LIMITS = {
  MAX_PRODUCT_IMAGES: 6,
  MAX_PRODUCT_IMAGE_BYTES: 5 * 1024 * 1024, // 5 MB
  MAX_KYC_BYTES: 10 * 1024 * 1024, // 10 MB
  ALLOWED_IMAGE_MIMES: ['image/jpeg', 'image/png', 'image/webp'],
  ALLOWED_KYC_MIMES: ['image/jpeg', 'image/png', 'application/pdf'],
} as const;

export type UploadItemStatus = 'selected' | 'uploading' | 'uploaded' | 'failed' | 'retrying';

export interface LocalMediaItem {
  localId: string;
  uri: string;
  fileName: string;
  mimeType: string;
  fileSizeBytes: number;
  status: UploadItemStatus;
  progress: number;
  error?: string;
  assetId?: string;
  publicUrl?: string | null;
  privateRef?: string | null;
  idempotencyKey: string;
}

/**
 * Detect the real image type from its leading bytes. Mobile pickers frequently
 * report a MIME that does not match the payload (HEIC renamed .jpg, missing
 * mimeType on Android), which the backend correctly rejects with 422. Sniffing
 * here keeps the declared type and the byte content in agreement.
 */
export function sniffMimeFromBytes(bytes: Uint8Array): string | null {
  if (bytes.length < 12) return null;
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg';
  if (
    bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47 &&
    bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a
  ) {
    return 'image/png';
  }
  const riff = String.fromCharCode(...bytes.subarray(0, 4));
  const webp = String.fromCharCode(...bytes.subarray(8, 12));
  if (riff === 'RIFF' && webp === 'WEBP') return 'image/webp';
  if (String.fromCharCode(...bytes.subarray(0, 5)) === '%PDF-') return 'application/pdf';
  return null;
}

const MIME_TO_EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'application/pdf': 'pdf',
};

function withMimeExtension(fileName: string, mimeType: string): string {
  const ext = MIME_TO_EXT[mimeType];
  if (!ext) return fileName;
  const base = fileName.replace(/\.[^.]+$/, '') || `upload-${Date.now()}`;
  return `${base}.${ext}`;
}

function normalizeMime(rawMime?: string | null, fileName?: string): string {
  const m = (rawMime || '').toLowerCase();
  if (m === 'image/jpg') return 'image/jpeg';
  if (m) return m;
  const lower = (fileName || '').toLowerCase();
  if (lower.endsWith('.png')) return 'image/png';
  if (lower.endsWith('.webp')) return 'image/webp';
  if (lower.endsWith('.pdf')) return 'application/pdf';
  return 'image/jpeg';
}

async function readHeadBytes(
  uri: string,
  byteLength = 24,
  webBlob?: Blob | null
): Promise<Uint8Array | null> {
  try {
    if (Platform.OS === 'web') {
      const blob = webBlob ?? (await (await fetch(uri)).blob());
      return new Uint8Array(await blob.slice(0, byteLength).arrayBuffer());
    }
    const base64 = await FileSystem.readAsStringAsync(uri, {
      encoding: (FileSystem as any).EncodingType?.Base64 ?? 'base64',
      position: 0,
      length: byteLength,
    });
    if (!base64) return null;
    return Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
  } catch {
    return null;
  }
}

export class OwnerMediaService {
  public static async pickProductImagesFromGallery(
    maxRemaining: number
  ): Promise<LocalMediaItem[]> {
    const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!perm.granted) {
      throw new Error('Gallery permission is required to select product photos.');
    }

    const res = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      selectionLimit: Math.max(1, maxRemaining),
      quality: 0.75,
      // iOS: transcode HEIC/HEIF to a compatible format so the bytes and the
      // declared MIME always agree (the picker otherwise reports image/jpeg
      // for HEIC payloads, which the backend rejects).
      preferredAssetRepresentationMode: 'compatible',
    } as any);

    if (res.canceled || !res.assets?.length) return [];

    return res.assets.slice(0, maxRemaining).map((a, idx) => {
      const fileName = a.fileName || `product-${Date.now()}-${idx}.jpg`;
      const mimeType = normalizeMime(a.mimeType, fileName);
      const size = a.fileSize || 0;
      this.validateProductImage(mimeType, size);
      return {
        localId: `${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 7)}`,
        uri: a.uri,
        fileName,
        mimeType,
        fileSizeBytes: size,
        status: 'selected',
        progress: 0,
        idempotencyKey: `prod-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 8)}`,
      };
    });
  }

  public static async captureProductPhotoWithCamera(): Promise<LocalMediaItem | null> {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) {
      throw new Error('Camera permission is required to capture product photos.');
    }

    const res = await ImagePicker.launchCameraAsync({
      mediaTypes: ['images'],
      quality: 0.75,
      preferredAssetRepresentationMode: 'compatible',
    } as any);

    if (res.canceled || !res.assets?.[0]) return null;
    const a = res.assets[0];
    const fileName = a.fileName || `camera-${Date.now()}.jpg`;
    const mimeType = normalizeMime(a.mimeType, fileName);
    const size = a.fileSize || 0;
    this.validateProductImage(mimeType, size);

    return {
      localId: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      uri: a.uri,
      fileName,
      mimeType,
      fileSizeBytes: size,
      status: 'selected',
      progress: 0,
      idempotencyKey: `cam-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    };
  }

  public static async pickKycDocument(): Promise<LocalMediaItem | null> {
    const res = await DocumentPicker.getDocumentAsync({
      type: ['application/pdf', 'image/jpeg', 'image/png'],
      copyToCacheDirectory: true,
    });

    if (res.canceled || !res.assets?.[0]) return null;
    const a = res.assets[0];
    const fileName = a.name || `kyc-${Date.now()}.pdf`;
    const mimeType = normalizeMime(a.mimeType, fileName);
    const size = a.size || 0;

    if (!(OWNER_MEDIA_LIMITS.ALLOWED_KYC_MIMES as readonly string[]).includes(mimeType)) {
      throw new Error('Only PDF, JPG, or PNG files are allowed for KYC documents.');
    }
    if (size > OWNER_MEDIA_LIMITS.MAX_KYC_BYTES) {
      throw new Error('KYC document exceeds the 10 MB size limit.');
    }

    return {
      localId: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      uri: a.uri,
      fileName,
      mimeType,
      fileSizeBytes: size,
      status: 'selected',
      progress: 0,
      idempotencyKey: `kyc-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    };
  }

  private static validateProductImage(mimeType: string, size: number) {
    const accepted = [...OWNER_MEDIA_LIMITS.ALLOWED_IMAGE_MIMES, 'image/heic', 'image/heif'];
    if (!accepted.includes(mimeType)) {
      throw new Error('Only JPG, PNG, or WebP images are supported for products.');
    }
    if (size > OWNER_MEDIA_LIMITS.MAX_PRODUCT_IMAGE_BYTES) {
      throw new Error('Product image exceeds the 5 MB size limit.');
    }
  }

  public static async uploadMediaItem(
    item: LocalMediaItem,
    category: 'PRODUCT_IMAGE' | 'KYC_DOCUMENT',
    onProgress?: (pct: number) => void
  ): Promise<{ assetId: string; publicUrl: string | null; privateRef: string | null }> {
    let resolvedSize = item.fileSizeBytes > 0 ? item.fileSizeBytes : 1024;
    let webBlob: Blob | null = null;

    if (Platform.OS === 'web') {
      const localResp = await fetch(item.uri);
      webBlob = await localResp.blob();
      if (webBlob.size > 0) {
        resolvedSize = webBlob.size;
      }
    } else if (item.fileSizeBytes <= 0) {
      try {
        const info = await FileSystem.getInfoAsync(item.uri);
        if (info.exists && 'size' in info && typeof info.size === 'number') {
          resolvedSize = info.size;
        }
      } catch {
        // fallback to 1024 if file size check fails on content:// URI
      }
    }

    // Align the declared MIME/filename with the real payload bytes before init.
    const head = await readHeadBytes(item.uri, 24, webBlob);
    const sniffedMime = head ? sniffMimeFromBytes(head) : null;
    if (sniffedMime && sniffedMime !== item.mimeType) {
      item = { ...item, mimeType: sniffedMime, fileName: withMimeExtension(item.fileName, sniffedMime) };
    }

    if (onProgress) onProgress(15);

    const initRes = await apiClient.post<
      ApiResponse<{ assetId: string; uploadUrl: string; status: string; publicUrl: string | null }>
    >('/owner/shop/media/init', {
      category,
      originalName: item.fileName,
      mimeType: item.mimeType,
      fileSizeBytes: resolvedSize,
      idempotencyKey: item.idempotencyKey,
    });

    const { assetId, uploadUrl } = initRes.data.data;
    if (onProgress) onProgress(40);

    const accessToken = await SecureTokenStorage.getAccessToken();
    const deviceSecret = await SecureTokenStorage.getDeviceSecret();
    const fullUrl = `${Config.api.baseUrl}${uploadUrl}`;
    const headers: Record<string, string> = {
      'Content-Type': item.mimeType,
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
      ...(deviceSecret ? { 'X-Device-Id': deviceSecret } : {}),
    };

    if (Platform.OS === 'web') {
      const putRes = await fetch(fullUrl, {
        method: 'PUT',
        headers,
        body: webBlob!,
      });
      const bodyText = await putRes.text();
      if (!putRes.ok) {
        let msg = `Upload failed (${putRes.status})`;
        try {
          const parsed = JSON.parse(bodyText);
          if (parsed?.error?.message) msg = parsed.error.message;
        } catch {
          // ignore
        }
        throw new Error(msg);
      }
      if (onProgress) onProgress(100);
      const parsed = JSON.parse(bodyText);
      return {
        assetId: parsed.data.assetId || assetId,
        publicUrl: parsed.data.publicUrl || null,
        privateRef: parsed.data.privateRef || null,
      };
    }

    const uploadResult = await FileSystem.uploadAsync(fullUrl, item.uri, {
      httpMethod: 'PUT',
      uploadType: (FileSystem as any).FileSystemUploadType?.BINARY_CONTENT ?? 0,
      headers,
    });

    if (uploadResult.status < 200 || uploadResult.status >= 300) {
      let msg = `Upload failed (${uploadResult.status})`;
      try {
        const parsed = JSON.parse(uploadResult.body);
        if (parsed?.error?.message) msg = parsed.error.message;
      } catch {
        // ignore
      }
      throw new Error(msg);
    }

    if (onProgress) onProgress(100);
    const parsed = JSON.parse(uploadResult.body);
    return {
      assetId: parsed.data.assetId,
      publicUrl: parsed.data.publicUrl || null,
      privateRef: parsed.data.privateRef || null,
    };
  }

  public static async getSignedKycUrl(assetId: string): Promise<string> {
    const res = await apiClient.get<ApiResponse<{ signedUrl: string }>>(
      `/owner/shop/media/kyc/${assetId}/signed-url`
    );
    return `${Config.api.baseUrl}${res.data.data.signedUrl}`;
  }

  public static async deleteMediaAsset(assetId: string): Promise<void> {
    await apiClient.delete(`/owner/shop/media/${assetId}`);
  }
}
