/**
 * GymDeck Central — Dedicated PostgreSQL Migration Runner
 *
 * Strictly operates against `CENTRAL_DATABASE_URL` and records applied files
 * in `gymdeck_central_schema_migrations` inside the Central database.
 *
 * Usage:
 *   npx tsx shared/central-database/migrate.ts           # Apply pending migrations
 *   npx tsx shared/central-database/migrate.ts --status  # Inspect migration status
 *   npx tsx shared/central-database/migrate.ts --baseline # Baseline existing schema
 */

import * as fs from 'fs';
import * as path from 'path';
import * as crypto from 'crypto';
import * as dotenv from 'dotenv';
import { Pool } from 'pg';

dotenv.config({ path: path.resolve(process.cwd(), '.env.central') });
dotenv.config();

import { getCentralDatabasePool, closeCentralDatabasePool } from './index';

const MIGRATIONS_DIR = path.join(__dirname, 'migrations');
const MIGRATIONS_TABLE = 'gymdeck_central_schema_migrations';

export interface CentralMigrationRecord {
  filename: string;
  checksum: string;
  applied_at: Date;
}

export async function ensureCentralMigrationsTable(pool: Pool): Promise<void> {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS ${MIGRATIONS_TABLE} (
      id SERIAL PRIMARY KEY,
      filename VARCHAR(255) NOT NULL UNIQUE,
      checksum VARCHAR(64) NOT NULL,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);
}

export function getCentralMigrationFiles(): string[] {
  if (!fs.existsSync(MIGRATIONS_DIR)) {
    return [];
  }
  return fs
    .readdirSync(MIGRATIONS_DIR)
    .filter((f) => f.endsWith('.sql'))
    .sort((a, b) => a.localeCompare(b));
}

export function computeSqlChecksum(content: string): string {
  return crypto.createHash('sha256').update(content, 'utf8').digest('hex');
}

export async function getAppliedCentralMigrations(pool: Pool): Promise<Map<string, CentralMigrationRecord>> {
  const result = await pool.query<CentralMigrationRecord>(
    `SELECT filename, checksum, applied_at FROM ${MIGRATIONS_TABLE} ORDER BY id ASC`
  );
  const map = new Map<string, CentralMigrationRecord>();
  for (const row of result.rows) {
    map.set(row.filename, row);
  }
  return map;
}

const REQUIRED_FOUNDATION_TABLES = [
  'central_roles',
  'central_admin_users',
  'central_admin_sessions',
  'central_admin_refresh_tokens',
  'central_admin_mfa_recovery_codes',
  'central_audit_logs',
  'central_applications',
  'central_app_releases',
] as const;

export async function verifyBaselineCompatibility(pool: Pool, filename: string): Promise<void> {
  const tablesRes = await pool.query<{ table_name: string }>(
    `SELECT table_name FROM information_schema.tables WHERE table_schema = 'public'`
  );
  const existingTables = new Set(tablesRes.rows.map((r) => r.table_name));

  const missingFoundation = REQUIRED_FOUNDATION_TABLES.filter((t) => !existingTables.has(t));
  if (missingFoundation.length > 0) {
    throw new Error(
      `Cannot baseline ${filename}: database is empty or missing required foundation tables (${missingFoundation.join(', ')}). Run normal migrations instead.`
    );
  }

  if (filename === '0001_central_security_hardening.sql') {
    if (!existingTables.has('central_admin_mfa_challenges')) {
      throw new Error(
        `Cannot baseline ${filename}: missing required table central_admin_mfa_challenges.`
      );
    }
    const trigRes = await pool.query<{ tgname: string }>(
      `SELECT t.tgname FROM pg_trigger t JOIN pg_class c ON t.tgrelid = c.oid WHERE c.relname = 'central_audit_logs' AND NOT t.tgisinternal`
    );
    const triggers = new Set(trigRes.rows.map((r) => r.tgname));
    if (!triggers.has('trg_prevent_central_audit_truncate')) {
      throw new Error(
        `Cannot baseline ${filename}: missing required trigger trg_prevent_central_audit_truncate on central_audit_logs.`
      );
    }
  }
}

export async function runCentralMigrations(options: { statusOnly?: boolean; baseline?: boolean } = {}): Promise<{
  applied: string[];
  pending: string[];
}> {
  const pool = getCentralDatabasePool();
  await ensureCentralMigrationsTable(pool);

  const files = getCentralMigrationFiles();
  const appliedMap = await getAppliedCentralMigrations(pool);
  const applied: string[] = [];
  const pending: string[] = [];

  for (const file of files) {
    const filePath = path.join(MIGRATIONS_DIR, file);
    const sql = fs.readFileSync(filePath, 'utf8');
    const checksum = computeSqlChecksum(sql);
    const existing = appliedMap.get(file);

    if (existing) {
      if (existing.checksum !== checksum) {
        throw new Error(
          `Central migration checksum mismatch for ${file}: expected ${existing.checksum}, got ${checksum}`
        );
      }
      applied.push(file);
      continue;
    }

    pending.push(file);
  }

  if (options.statusOnly) {
    console.log(`[CentralMigrate] Applied (${applied.length}): ${applied.join(', ') || 'none'}`);
    console.log(`[CentralMigrate] Pending (${pending.length}): ${pending.join(', ') || 'none'}`);
    return { applied, pending };
  }

  for (const file of pending) {
    const filePath = path.join(MIGRATIONS_DIR, file);
    const sql = fs.readFileSync(filePath, 'utf8');
    const checksum = computeSqlChecksum(sql);

    if (options.baseline) {
      await verifyBaselineCompatibility(pool, file);
      await pool.query(
        `INSERT INTO ${MIGRATIONS_TABLE} (filename, checksum) VALUES ($1, $2)`,
        [file, checksum]
      );
      console.log(`[CentralMigrate] Baselined ${file}`);
      continue;
    }

    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query(sql);
      await client.query(
        `INSERT INTO ${MIGRATIONS_TABLE} (filename, checksum) VALUES ($1, $2)`,
        [file, checksum]
      );
      await client.query('COMMIT');
      applied.push(file);
      console.log(`[CentralMigrate] Applied ${file}`);
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  return { applied, pending: [] };
}

async function main(): Promise<void> {
  const args = new Set(process.argv.slice(2));
  const statusOnly = args.has('--status');
  const baseline = args.has('--baseline');

  try {
    await runCentralMigrations({ statusOnly, baseline });
  } finally {
    await closeCentralDatabasePool();
  }
}

if (require.main === module) {
  main().catch((err) => {
    console.error('[CentralMigrate] Fatal migration error:', err);
    process.exit(1);
  });
}
