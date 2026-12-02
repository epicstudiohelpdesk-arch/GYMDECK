/**
 * GymDeck Owner Mobile - ISO/IEC 18004 QR Matrix Generator
 * Uses the same qr-lib encoder and quiet zone as Desktop gymCheckinQr.js.
 */

// @ts-ignore - pure JS QR generator module
import { qrcode } from './qrLib';

export const QR_QUIET_ZONE = 3;

export function getQRMatrix(payload: string): boolean[][] | null {
  if (!payload) return null;
  try {
    const qr = qrcode(0, 'Q');
    qr.addData(payload);
    qr.make();

    const count: number = qr.getModuleCount();
    return Array.from({ length: count }, (_, r) =>
      Array.from({ length: count }, (_, c) => Boolean(qr.isDark(r, c)))
    );
  } catch {
    return null;
  }
}

export function isFinderModule(r: number, c: number, n: number): boolean {
  return (r < 7 && c < 7) || (r < 7 && c >= n - 7) || (r >= n - 7 && c < 7);
}
