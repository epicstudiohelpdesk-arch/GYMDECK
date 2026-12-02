/**
 * GymDeck Central — Isolated Environment Configuration
 *
 * Strictly separated from gym-tenant runtime configuration (`shared/config`).
 * Enforces separate database credentials, signing secrets, MFA encryption key,
 * and promotional manifest signing key.
 */

import { z } from 'zod';

const DEFAULT_DEV_CENTRAL_DB_URL =
  'postgresql://gymdeck_central_user:gymdeck_central_dev_password@localhost:5432/gymdeck_central';
const DEFAULT_DEV_CENTRAL_JWT_SECRET =
  'central-dev-only-jwt-secret-must-override-in-prod-min-32-chars';
const DEFAULT_DEV_CENTRAL_MFA_KEY =
  '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef';
const DEFAULT_DEV_CENTRAL_PROMO_SECRET =
  'central-dev-only-promo-hmac-secret-must-override-in-prod-32c';

const BooleanFromEnvSchema = z.preprocess((val) => {
  if (typeof val === 'boolean') return val;
  if (typeof val === 'string') {
    const normalized = val.trim().toLowerCase();
    if (normalized === 'true' || normalized === '1' || normalized === 'yes') return true;
    if (normalized === 'false' || normalized === '0' || normalized === 'no' || normalized === '') {
      return false;
    }
  }
  return val;
}, z.boolean());

const CentralEnvSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'staging', 'production']).default('development'),
  CENTRAL_DATABASE_URL: z.string().min(1).optional(),
  CENTRAL_DATABASE_SSL_MODE: z.enum(['disable', 'require', 'verify-ca', 'verify-full']).optional(),
  CENTRAL_DATABASE_SSL_CA: z.string().optional(),
  CENTRAL_DB_POOL_MAX: z.coerce.number().int().min(2).max(50).default(10),

  CENTRAL_JWT_SECRET: z.string().min(32).optional(),
  CENTRAL_ACCESS_TOKEN_TTL_SECONDS: z.coerce.number().int().min(60).max(3600).default(900),
  CENTRAL_MFA_CHALLENGE_TTL_SECONDS: z.coerce.number().int().min(60).max(900).default(300),
  CENTRAL_REFRESH_TOKEN_TTL_SECONDS: z.coerce.number().int().min(3600).max(2592000).default(604800),

  CENTRAL_MFA_ENCRYPTION_KEY: z.string().min(32).optional(),
  CENTRAL_PROMO_SIGNING_SECRET: z.string().min(32).optional(),
  CENTRAL_PROMO_MANIFEST_TTL_SECONDS: z.coerce.number().int().min(30).max(86400).default(300),

  CENTRAL_TELEMETRY_INGEST_KEY: z.string().min(16).optional(),
  CENTRAL_CORS_ORIGINS: z
    .string()
    .default('http://localhost:5174,http://127.0.0.1:5174'),
  CENTRAL_COOKIE_SECURE: BooleanFromEnvSchema.optional(),
  CENTRAL_LOGIN_MAX_FAILURES: z.coerce.number().int().min(3).max(20).default(5),
  CENTRAL_LOGIN_LOCKOUT_MINUTES: z.coerce.number().int().min(1).max(1440).default(15),
});

export interface CentralConfig {
  nodeEnv: 'development' | 'test' | 'staging' | 'production';
  databaseUrl: string;
  databaseSslMode?: 'disable' | 'require' | 'verify-ca' | 'verify-full';
  databaseSslCa?: string;
  dbPoolMax: number;
  jwtSecret: string;
  accessTokenTtlSeconds: number;
  mfaChallengeTtlSeconds: number;
  refreshTokenTtlSeconds: number;
  mfaEncryptionKey: string;
  promoSigningSecret: string;
  promoManifestTtlSeconds: number;
  telemetryIngestKey?: string;
  corsOrigins: string[];
  cookieSecure: boolean;
  loginMaxFailures: number;
  loginLockoutMinutes: number;
}

function normalizeHostAlias(hostname: string): string {
  const lower = hostname.toLowerCase().replace(/^\[|\]$/g, '');
  if (lower === 'localhost' || lower === '127.0.0.1' || lower === '::1' || lower === '0.0.0.0') {
    return 'local-loopback';
  }
  return lower;
}

/**
 * Best-effort URL identity normalization for local/host alias comparison.
 * Note: URL comparison alone cannot prove two distinct hostnames/CNAMEs or
 * Unix sockets do not point to the same PostgreSQL cluster; separate DB roles
 * (`central_migrator` / `central_app_rw`) provide the authoritative boundary.
 */
function normalizeDbUrlIdentity(urlStr: string): { hostPortDb: string; user: string } | null {
  try {
    const parsed = new URL(urlStr);
    const port = parsed.port || '5432';
    const host = normalizeHostAlias(parsed.hostname);
    return {
      hostPortDb: `${host}:${port}${parsed.pathname}`,
      user: decodeURIComponent(parsed.username),
    };
  } catch {
    return null;
  }
}

function isValidHexOrBase64Key(rawKey: string): boolean {
  if (/^[0-9a-fA-F]{64}$/.test(rawKey)) {
    return true;
  }
  try {
    const decoded = Buffer.from(rawKey, 'base64');
    return decoded.length === 32;
  } catch {
    return false;
  }
}

/**
 * Validate and materialize Central configuration.
 * Fails closed whenever Central isolation invariants are violated.
 */
export function validateCentralEnvironmentConfig(
  env: NodeJS.ProcessEnv = process.env
): CentralConfig {
  const parsed = CentralEnvSchema.safeParse(env);
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
    throw new Error(`Invalid GymDeck Central configuration: ${issues}`);
  }

  const raw = parsed.data;
  const isStrictEnv = raw.NODE_ENV === 'production' || raw.NODE_ENV === 'staging';

  const databaseUrl = raw.CENTRAL_DATABASE_URL || (isStrictEnv ? '' : DEFAULT_DEV_CENTRAL_DB_URL);
  const jwtSecret = raw.CENTRAL_JWT_SECRET || (isStrictEnv ? '' : DEFAULT_DEV_CENTRAL_JWT_SECRET);
  const mfaEncryptionKey =
    raw.CENTRAL_MFA_ENCRYPTION_KEY || (isStrictEnv ? '' : DEFAULT_DEV_CENTRAL_MFA_KEY);
  const promoSigningSecret =
    raw.CENTRAL_PROMO_SIGNING_SECRET || (isStrictEnv ? '' : DEFAULT_DEV_CENTRAL_PROMO_SECRET);

  if (isStrictEnv) {
    const missing: string[] = [];
    if (!raw.CENTRAL_DATABASE_URL) missing.push('CENTRAL_DATABASE_URL');
    if (!raw.CENTRAL_JWT_SECRET) missing.push('CENTRAL_JWT_SECRET');
    if (!raw.CENTRAL_MFA_ENCRYPTION_KEY) missing.push('CENTRAL_MFA_ENCRYPTION_KEY');
    if (!raw.CENTRAL_PROMO_SIGNING_SECRET) missing.push('CENTRAL_PROMO_SIGNING_SECRET');

    if (missing.length > 0) {
      throw new Error(
        `Missing required GymDeck Central secrets/config in ${raw.NODE_ENV}: ${missing.join(', ')}`
      );
    }

    if (jwtSecret === DEFAULT_DEV_CENTRAL_JWT_SECRET) {
      throw new Error('CENTRAL_JWT_SECRET cannot use development default in staging/production');
    }
    if (mfaEncryptionKey === DEFAULT_DEV_CENTRAL_MFA_KEY) {
      throw new Error('CENTRAL_MFA_ENCRYPTION_KEY cannot use development default in staging/production');
    }
    if (promoSigningSecret === DEFAULT_DEV_CENTRAL_PROMO_SECRET) {
      throw new Error(
        'CENTRAL_PROMO_SIGNING_SECRET cannot use development default in staging/production'
      );
    }
    if (!isValidHexOrBase64Key(mfaEncryptionKey)) {
      throw new Error(
        'CENTRAL_MFA_ENCRYPTION_KEY must be a 64-char hex string or base64-encoded 32-byte key in staging/production'
      );
    }
  }

  if (raw.NODE_ENV === 'production') {
    if (
      raw.CENTRAL_DATABASE_SSL_MODE !== 'verify-full' &&
      raw.CENTRAL_DATABASE_SSL_MODE !== 'verify-ca'
    ) {
      throw new Error(
        'Production Central database connections require CENTRAL_DATABASE_SSL_MODE=verify-full (preferred) or verify-ca; missing, disable, and require modes are rejected'
      );
    }
  }

  // Enforce strict isolation from gym-tenant PostgreSQL database & credentials in ALL environments
  if (env.DATABASE_URL && databaseUrl) {
    if (env.DATABASE_URL.trim() === databaseUrl.trim()) {
      throw new Error(
        'Database isolation violation: CENTRAL_DATABASE_URL must not match tenant DATABASE_URL'
      );
    }
    const tenantDb = normalizeDbUrlIdentity(env.DATABASE_URL);
    const centralDb = normalizeDbUrlIdentity(databaseUrl);
    if (tenantDb && centralDb && tenantDb.hostPortDb === centralDb.hostPortDb) {
      throw new Error(
        'Database isolation violation: CENTRAL_DATABASE_URL points to the same PostgreSQL database as DATABASE_URL'
      );
    }
    if (
      tenantDb &&
      centralDb &&
      tenantDb.user &&
      centralDb.user &&
      tenantDb.user === centralDb.user
    ) {
      throw new Error(
        'Credential isolation violation: CENTRAL_DATABASE_URL must use dedicated database credentials separate from DATABASE_URL'
      );
    }
  }

  // Enforce strict secret separation from tenant JWT secret
  if (env.JWT_SECRET && jwtSecret === env.JWT_SECRET) {
    throw new Error('Secret isolation violation: CENTRAL_JWT_SECRET must differ from tenant JWT_SECRET');
  }
  if (env.JWT_SECRET && promoSigningSecret === env.JWT_SECRET) {
    throw new Error(
      'Secret isolation violation: CENTRAL_PROMO_SIGNING_SECRET must differ from tenant JWT_SECRET'
    );
  }
  if (mfaEncryptionKey === jwtSecret || promoSigningSecret === jwtSecret) {
    throw new Error(
      'Secret isolation violation: CENTRAL_JWT_SECRET, CENTRAL_MFA_ENCRYPTION_KEY, and CENTRAL_PROMO_SIGNING_SECRET must be distinct'
    );
  }

  const corsOrigins = raw.CENTRAL_CORS_ORIGINS.split(',')
    .map((origin) => origin.trim())
    .filter(Boolean);

  if (corsOrigins.includes('*')) {
    throw new Error(
      'CORS isolation violation: CENTRAL_CORS_ORIGINS cannot contain wildcard "*" with credentialed requests'
    );
  }

  return {
    nodeEnv: raw.NODE_ENV,
    databaseUrl,
    databaseSslMode: raw.CENTRAL_DATABASE_SSL_MODE,
    databaseSslCa: raw.CENTRAL_DATABASE_SSL_CA,
    dbPoolMax: raw.CENTRAL_DB_POOL_MAX,
    jwtSecret,
    accessTokenTtlSeconds: raw.CENTRAL_ACCESS_TOKEN_TTL_SECONDS,
    mfaChallengeTtlSeconds: raw.CENTRAL_MFA_CHALLENGE_TTL_SECONDS,
    refreshTokenTtlSeconds: raw.CENTRAL_REFRESH_TOKEN_TTL_SECONDS,
    mfaEncryptionKey,
    promoSigningSecret,
    promoManifestTtlSeconds: raw.CENTRAL_PROMO_MANIFEST_TTL_SECONDS,
    telemetryIngestKey: raw.CENTRAL_TELEMETRY_INGEST_KEY,
    corsOrigins,
    cookieSecure: raw.CENTRAL_COOKIE_SECURE ?? isStrictEnv,
    loginMaxFailures: raw.CENTRAL_LOGIN_MAX_FAILURES,
    loginLockoutMinutes: raw.CENTRAL_LOGIN_LOCKOUT_MINUTES,
  };
}

let cachedCentralConfig: CentralConfig | null = null;

/**
 * Lazily load and cache Central configuration from `process.env`.
 */
export function getCentralConfig(): CentralConfig {
  if (!cachedCentralConfig) {
    cachedCentralConfig = validateCentralEnvironmentConfig(process.env);
  }
  return cachedCentralConfig;
}

/**
 * Clear cached Central configuration (intended for isolated unit tests).
 */
export function resetCentralConfigCache(): void {
  cachedCentralConfig = null;
}
