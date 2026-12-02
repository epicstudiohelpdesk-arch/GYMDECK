/**
 * GymDeck Central — Dedicated PostgreSQL Connection Pool & Drizzle Client
 *
 * Strictly isolated from the gym-tenant PostgreSQL database pool.
 * Uses `CENTRAL_DATABASE_URL` and Central SSL settings exclusively.
 */

import * as fs from 'fs';
import { Pool, PoolConfig } from 'pg';
import { drizzle, NodePgDatabase } from 'drizzle-orm/node-postgres';
import * as centralSchema from './schema';
import { CentralConfig, getCentralConfig } from '../central-config';

export type CentralDatabase = NodePgDatabase<typeof centralSchema>;

let centralPool: Pool | null = null;
let centralDbInstance: CentralDatabase | null = null;

/**
 * Resolve PostgreSQL TLS configuration for GymDeck Central.
 *
 * Production fails closed unless `CENTRAL_DATABASE_SSL_MODE` is `verify-full`
 * (preferred, enforces both CA chain and server hostname) or `verify-ca`
 * (verifies CA chain only; does NOT verify server hostname).
 */
export function resolveCentralSslConfig(cfg: CentralConfig = getCentralConfig()): PoolConfig['ssl'] {
  const mode = cfg.databaseSslMode;

  if (cfg.nodeEnv === 'production') {
    if (mode !== 'verify-full' && mode !== 'verify-ca') {
      throw new Error(
        'Production Central database connections require verified TLS (CENTRAL_DATABASE_SSL_MODE=verify-full or verify-ca); missing, disable, and require modes are rejected'
      );
    }
  }

  if (mode === 'disable' || !mode) {
    return false;
  }

  if (mode === 'require') {
    return { rejectUnauthorized: false };
  }

  let ca: string | undefined;
  if (cfg.databaseSslCa) {
    ca = cfg.databaseSslCa.includes('BEGIN CERTIFICATE')
      ? cfg.databaseSslCa
      : fs.readFileSync(cfg.databaseSslCa, 'utf8');
  }

  if (mode === 'verify-ca') {
    return {
      rejectUnauthorized: true,
      checkServerIdentity: () => undefined,
      ...(ca ? { ca } : {}),
    };
  }

  return {
    rejectUnauthorized: true,
    ...(ca ? { ca } : {}),
  };
}

export function getCentralDatabasePool(): Pool {
  if (!centralPool) {
    const cfg = getCentralConfig();
    centralPool = new Pool({
      connectionString: cfg.databaseUrl,
      max: cfg.dbPoolMax,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 5_000,
      application_name: 'gymdeck-central-control-plane',
      ssl: resolveCentralSslConfig(),
    });

    centralPool.on('error', (err) => {
      console.error('[CentralDB] Unexpected idle client error:', err.message);
    });
  }

  return centralPool;
}

export function getCentralDatabase(): CentralDatabase {
  if (!centralDbInstance) {
    centralDbInstance = drizzle(getCentralDatabasePool(), { schema: centralSchema });
  }
  return centralDbInstance;
}

export async function checkCentralDatabaseHealth(): Promise<{
  connected: boolean;
  latencyMs: number;
  databaseName?: string;
  error?: string;
}> {
  const started = Date.now();
  try {
    const pool = getCentralDatabasePool();
    const result = await pool.query<{ db_name: string }>('SELECT current_database() AS db_name');
    return {
      connected: true,
      latencyMs: Date.now() - started,
      databaseName: result.rows[0]?.db_name,
    };
  } catch (err) {
    return {
      connected: false,
      latencyMs: Date.now() - started,
      error: err instanceof Error ? err.message : 'Unknown Central database error',
    };
  }
}

export async function closeCentralDatabasePool(): Promise<void> {
  if (centralPool) {
    await centralPool.end();
    centralPool = null;
    centralDbInstance = null;
  }
}

export { centralSchema };
