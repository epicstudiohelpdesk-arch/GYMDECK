/**
 * GymDeck Central — RFC 6238 TOTP MFA & AES-256-GCM Secret Encryption
 *
 * Uses built-in Node.js `crypto` (zero external dependencies) for Base32 encoding,
 * TOTP generation/verification with replay-counter tracking, encrypted secret storage,
 * and single-use backup recovery codes.
 */

import * as crypto from 'crypto';
import { AppError } from '../errors';
import { constantTimeCompare, generateSecureToken, hashToken } from '../security/crypto';

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';
const TOTP_STEP_SECONDS = 30;
const TOTP_DIGITS = 6;

export function base32Encode(buffer: Buffer): string {
  let bits = 0;
  let value = 0;
  let output = '';

  for (let i = 0; i < buffer.length; i += 1) {
    value = (value << 8) | buffer[i]!;
    bits += 8;

    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31]!;
      bits -= 5;
    }
  }

  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31]!;
  }

  return output;
}

export function base32Decode(input: string): Buffer {
  const cleaned = input.toUpperCase().replace(/=+$/g, '').replace(/\s+/g, '');
  let bits = 0;
  let value = 0;
  const bytes: number[] = [];

  for (let i = 0; i < cleaned.length; i += 1) {
    const idx = BASE32_ALPHABET.indexOf(cleaned[i]!);
    if (idx === -1) {
      throw AppError.validation('Invalid Base32 TOTP secret');
    }

    value = (value << 5) | idx;
    bits += 5;

    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }

  return Buffer.from(bytes);
}

/**
 * Generate a 160-bit CSPRNG Base32 TOTP secret.
 */
export function generateTotpSecret(byteLength: number = 20): string {
  return base32Encode(crypto.randomBytes(byteLength));
}

/**
 * Build an `otpauth://` provisioning URI for authenticator apps.
 */
export function buildOtpAuthUri(params: {
  secret: string;
  accountEmail: string;
  issuer?: string;
}): string {
  const issuer = params.issuer ?? 'GymDeck Central';
  const label = `${encodeURIComponent(issuer)}:${encodeURIComponent(params.accountEmail)}`;
  const query = new URLSearchParams({
    secret: params.secret,
    issuer,
    algorithm: 'SHA1',
    digits: String(TOTP_DIGITS),
    period: String(TOTP_STEP_SECONDS),
  });
  return `otpauth://totp/${label}?${query.toString()}`;
}

/**
 * Compute an RFC 6238 6-digit TOTP code for a given time step counter.
 */
export function computeHotpForCounter(base32Secret: string, counter: number): string {
  const key = base32Decode(base32Secret);
  const counterBuf = Buffer.alloc(8);
  counterBuf.writeBigUInt64BE(BigInt(counter));

  const hmac = crypto.createHmac('sha1', key).update(counterBuf).digest();
  const offset = hmac[hmac.length - 1]! & 0x0f;
  const binary =
    ((hmac[offset]! & 0x7f) << 24) |
    ((hmac[offset + 1]! & 0xff) << 16) |
    ((hmac[offset + 2]! & 0xff) << 8) |
    (hmac[offset + 3]! & 0xff);

  const otp = binary % 10 ** TOTP_DIGITS;
  return otp.toString().padStart(TOTP_DIGITS, '0');
}

export function generateTotpCode(
  base32Secret: string,
  timestampMs: number = Date.now(),
  stepSeconds: number = TOTP_STEP_SECONDS
): string {
  const counter = Math.floor(timestampMs / 1000 / stepSeconds);
  return computeHotpForCounter(base32Secret, counter);
}

/**
 * Verify a candidate 6-digit TOTP token with ±1 step tolerance and replay prevention.
 */
export function verifyTotpCode(params: {
  base32Secret: string;
  code: string;
  timestampMs?: number;
  windowSteps?: number;
  lastUsedStep?: number | null;
}): { valid: boolean; matchedStep?: number } {
  const normalized = params.code.trim();
  if (!/^\d{6}$/.test(normalized)) {
    return { valid: false };
  }

  const nowMs = params.timestampMs ?? Date.now();
  const currentStep = Math.floor(nowMs / 1000 / TOTP_STEP_SECONDS);
  const windowSteps = params.windowSteps ?? 1;

  for (let delta = -windowSteps; delta <= windowSteps; delta += 1) {
    const candidateStep = currentStep + delta;
    if (candidateStep < 0) continue;
    if (params.lastUsedStep !== undefined && params.lastUsedStep !== null && candidateStep <= params.lastUsedStep) {
      continue;
    }

    const expected = computeHotpForCounter(params.base32Secret, candidateStep);
    if (constantTimeCompare(normalized, expected)) {
      return { valid: true, matchedStep: candidateStep };
    }
  }

  return { valid: false };
}

/**
 * Derive a strict 32-byte AES-256 key from `CENTRAL_MFA_ENCRYPTION_KEY`.
 */
export function deriveMfaAesKey(rawKey: string): Buffer {
  if (/^[0-9a-fA-F]{64}$/.test(rawKey)) {
    return Buffer.from(rawKey, 'hex');
  }
  try {
    const b64 = Buffer.from(rawKey, 'base64');
    if (b64.length === 32) {
      return b64;
    }
  } catch {
    // Fall through to SHA-256 domain separation
  }
  return crypto.createHash('sha256').update(`gymdeck-central-mfa:${rawKey}`).digest();
}

/**
 * Encrypt a plaintext Base32 TOTP secret using AES-256-GCM.
 * Format: `v1:<ivHex>:<authTagHex>:<cipherHex>`
 */
export function encryptMfaSecret(plaintextSecret: string, rawKey: string): string {
  const key = deriveMfaAesKey(rawKey);
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintextSecret, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();
  return `v1:${iv.toString('hex')}:${authTag.toString('hex')}:${encrypted.toString('hex')}`;
}

/**
 * Decrypt an AES-256-GCM encrypted TOTP secret.
 */
export function decryptMfaSecret(encryptedPayload: string, rawKey: string): string {
  const parts = encryptedPayload.split(':');
  if (parts.length !== 4 || parts[0] !== 'v1') {
    throw AppError.internal('Invalid encrypted MFA secret envelope');
  }

  const [, ivHex, authTagHex, cipherHex] = parts;
  const key = deriveMfaAesKey(rawKey);
  const iv = Buffer.from(ivHex!, 'hex');
  const authTag = Buffer.from(authTagHex!, 'hex');
  const ciphertext = Buffer.from(cipherHex!, 'hex');

  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(authTag);
  const plaintext = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  return plaintext.toString('utf8');
}

/**
 * Generate single-use backup recovery codes and their SHA-256 hashes.
 */
export function generateMfaRecoveryCodes(count: number = 8): {
  plaintextCodes: string[];
  codeHashes: string[];
} {
  const plaintextCodes: string[] = [];
  const codeHashes: string[] = [];

  for (let i = 0; i < count; i += 1) {
    const raw = generateSecureToken(5).toUpperCase().slice(0, 10);
    const formatted = `${raw.slice(0, 5)}-${raw.slice(5, 10)}`;
    plaintextCodes.push(formatted);
    codeHashes.push(hashToken(formatted));
  }

  return { plaintextCodes, codeHashes };
}
