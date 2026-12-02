/**
 * GymDeck Central — Isolated Internal Admin JWT Utilities
 *
 * Enforces strict issuer (`gymdeck-central-auth`), audience (`gymdeck-central`),
 * purpose (`central_access` vs `central_mfa_challenge`), and constant-time HMAC-SHA256
 * verification using `CENTRAL_JWT_SECRET`. Tenant tokens are always rejected.
 */

import * as crypto from 'crypto';
import { AppError } from '../errors';
import { constantTimeCompare } from '../security/crypto';

export const CENTRAL_JWT_ISSUER = 'gymdeck-central-auth';
export const CENTRAL_JWT_AUDIENCE = 'gymdeck-central';

export type CentralRoleKey =
  | 'SUPER_ADMIN'
  | 'ENGINEERING_ADMIN'
  | 'MARKETING_ADMIN'
  | 'CUSTOMER_OPERATIONS'
  | 'ANALYST';

export type CentralTokenPurpose = 'central_access' | 'central_mfa_challenge';

export interface CentralAccessTokenPayload {
  sub: string;
  adminUserId: string;
  email: string;
  roleKey: CentralRoleKey;
  sessionId: string;
  jti: string;
  purpose: 'central_access';
  iss: typeof CENTRAL_JWT_ISSUER;
  aud: typeof CENTRAL_JWT_AUDIENCE;
  iat: number;
  exp: number;
}

export interface CentralMfaChallengePayload {
  sub: string;
  adminUserId: string;
  email: string;
  purpose: 'central_mfa_challenge';
  jti: string;
  iss: typeof CENTRAL_JWT_ISSUER;
  aud: typeof CENTRAL_JWT_AUDIENCE;
  iat: number;
  exp: number;
}

function base64UrlEncode(input: string): string {
  return Buffer.from(input, 'utf8')
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function base64UrlDecode(input: string): string {
  let base64 = input.replace(/-/g, '+').replace(/_/g, '/');
  while (base64.length % 4 !== 0) {
    base64 += '=';
  }
  return Buffer.from(base64, 'base64').toString('utf8');
}

function signRawCentralJwt(payload: object, secret: string): string {
  const header = base64UrlEncode(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const body = base64UrlEncode(JSON.stringify(payload));
  const signingInput = `${header}.${body}`;
  const signature = crypto
    .createHmac('sha256', secret)
    .update(signingInput)
    .digest('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');

  return `${signingInput}.${signature}`;
}

/**
 * Issue a short-lived GymDeck Central access token bound to a server session.
 */
export function signCentralAccessToken(
  input: {
    adminUserId: string;
    email: string;
    roleKey: CentralRoleKey;
    sessionId: string;
    jti?: string;
  },
  secret: string,
  ttlSeconds: number
): string {
  const now = Math.floor(Date.now() / 1000);
  const payload: CentralAccessTokenPayload = {
    sub: input.adminUserId,
    adminUserId: input.adminUserId,
    email: input.email,
    roleKey: input.roleKey,
    sessionId: input.sessionId,
    jti: input.jti || crypto.randomUUID(),
    purpose: 'central_access',
    iss: CENTRAL_JWT_ISSUER,
    aud: CENTRAL_JWT_AUDIENCE,
    iat: now,
    exp: now + ttlSeconds,
  };
  return signRawCentralJwt(payload, secret);
}

/**
 * Issue a short-lived pre-authentication MFA challenge token (cannot access admin APIs).
 */
export function signCentralMfaChallengeToken(
  input: {
    adminUserId: string;
    email: string;
    jti?: string;
  },
  secret: string,
  ttlSeconds: number
): string {
  const now = Math.floor(Date.now() / 1000);
  const payload: CentralMfaChallengePayload = {
    sub: input.adminUserId,
    adminUserId: input.adminUserId,
    email: input.email,
    purpose: 'central_mfa_challenge',
    jti: input.jti || crypto.randomUUID(),
    iss: CENTRAL_JWT_ISSUER,
    aud: CENTRAL_JWT_AUDIENCE,
    iat: now,
    exp: now + ttlSeconds,
  };
  return signRawCentralJwt(payload, secret);
}

/**
 * Verify a GymDeck Central JWT and enforce strict issuer, audience, and purpose claims.
 */
export function verifyCentralJwt<T extends CentralAccessTokenPayload | CentralMfaChallengePayload>(
  token: string,
  secret: string,
  expectedPurpose: T['purpose']
): T {
  const parts = token.split('.');
  if (parts.length !== 3) {
    throw AppError.unauthorized('Malformed Central token format');
  }

  const [encodedHeader, encodedPayload, signature] = parts;
  const signingInput = `${encodedHeader}.${encodedPayload}`;

  const expectedSignature = crypto
    .createHmac('sha256', secret)
    .update(signingInput)
    .digest('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');

  if (!signature || !constantTimeCompare(signature, expectedSignature)) {
    throw AppError.unauthorized('Invalid Central token signature');
  }

  let parsedHeader: { alg?: string; typ?: string };
  let payload: Record<string, unknown>;
  try {
    parsedHeader = JSON.parse(base64UrlDecode(encodedHeader!)) as { alg?: string; typ?: string };
    payload = JSON.parse(base64UrlDecode(encodedPayload!)) as Record<string, unknown>;
  } catch {
    throw AppError.unauthorized('Corrupted Central token payload');
  }

  if (parsedHeader.alg !== 'HS256' || parsedHeader.typ !== 'JWT') {
    throw AppError.unauthorized('Unsupported Central token header');
  }
  if (payload.iss !== CENTRAL_JWT_ISSUER || payload.aud !== CENTRAL_JWT_AUDIENCE) {
    throw AppError.unauthorized('Token does not belong to GymDeck Central');
  }
  if (payload.purpose !== expectedPurpose) {
    throw AppError.unauthorized('Invalid Central token purpose');
  }

  const now = Math.floor(Date.now() / 1000);
  if (typeof payload.exp !== 'number' || payload.exp <= now) {
    throw AppError.unauthorized('Central token has expired');
  }

  return payload as unknown as T;
}
