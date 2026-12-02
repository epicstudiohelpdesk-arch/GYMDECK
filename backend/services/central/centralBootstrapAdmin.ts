/**
 * GymDeck Central — Hardened One-Time CLI Super Admin Bootstrap Script
 *
 * Security invariants (Phase C.2 / C1-08):
 * - Permitted ONLY when zero `SUPER_ADMIN` accounts exist in `central_admin_users`.
 * - Uses a PostgreSQL transaction-scoped advisory lock (`pg_advisory_xact_lock`)
 *   so concurrent bootstrap invocations cannot create multiple initial accounts.
 * - Prohibits `--password` CLI arguments (prevents exposure in `ps` listings).
 * - Accepts secret input only via `CENTRAL_BOOTSTRAP_PASSWORD` or masked TTY prompt.
 *
 * Recovery procedure if the initial SUPER_ADMIN becomes inaccessible:
 *   An authorized DBA/operator with out-of-band PostgreSQL access must revoke or
 *   update the locked/lost account via an audited emergency maintenance runbook
 *   (or another existing SUPER_ADMIN must reset/provision access via `/v1/central/admin/users`).
 */

import * as path from 'path';
import * as dotenv from 'dotenv';
import { eq, sql } from 'drizzle-orm';

dotenv.config({ path: path.resolve(process.cwd(), '.env.central') });
dotenv.config();

import {
  CentralDatabase,
  closeCentralDatabasePool,
  getCentralDatabase,
  centralSchema,
} from '../../shared/central-database';
import { hashPassword } from '../../shared/security/crypto';

const BOOTSTRAP_ADVISORY_LOCK_KEY = 928374651;

function readArg(flag: string): string | undefined {
  const idx = process.argv.indexOf(flag);
  if (idx !== -1 && process.argv[idx + 1]) {
    return process.argv[idx + 1];
  }
  return undefined;
}

export function assertNoCliPasswordArg(argv: readonly string[] = process.argv): void {
  for (const arg of argv) {
    if (arg === '--password' || arg.startsWith('--password=') || arg === '-p') {
      throw new Error(
        'Passing plaintext passwords via CLI arguments is prohibited. Set CENTRAL_BOOTSTRAP_PASSWORD or use the interactive prompt.'
      );
    }
  }
}

async function promptMaskedPassword(promptText: string): Promise<string> {
  if (!process.stdin.isTTY) {
    throw new Error(
      'CENTRAL_BOOTSTRAP_PASSWORD environment variable is required in non-interactive mode.'
    );
  }

  return new Promise((resolve, reject) => {
    const stdin = process.stdin;
    const stdout = process.stdout;
    let buffer = '';

    stdout.write(promptText);
    stdin.setRawMode(true);
    stdin.resume();
    stdin.setEncoding('utf8');

    const cleanup = () => {
      stdin.setRawMode(false);
      stdin.pause();
      stdin.removeListener('data', onData);
    };

    const onData = (char: string) => {
      if (char === '\r' || char === '\n') {
        stdout.write('\n');
        cleanup();
        resolve(buffer);
      } else if (char === '\u0003') {
        stdout.write('\n');
        cleanup();
        reject(new Error('Bootstrap cancelled by operator'));
      } else if (char === '\u007f' || char === '\b') {
        if (buffer.length > 0) {
          buffer = buffer.slice(0, -1);
        }
      } else {
        buffer += char;
      }
    };

    stdin.on('data', onData);
  });
}

export async function bootstrapInitialSuperAdmin(
  input: {
    email: string;
    fullName: string;
    password: string;
  },
  db: CentralDatabase = getCentralDatabase()
): Promise<{ id: string; email: string; roleKey: 'SUPER_ADMIN' }> {
  const email = input.email.trim().toLowerCase();
  const fullName = input.fullName.trim();

  if (!email || !email.includes('@')) {
    throw new Error('Valid email required via --email or CENTRAL_BOOTSTRAP_EMAIL');
  }
  if (!fullName || fullName.length < 2) {
    throw new Error('Full name required via --name or CENTRAL_BOOTSTRAP_NAME');
  }
  if (input.password.length < 12) {
    throw new Error('Bootstrap password must be at least 12 characters long');
  }

  const passwordHash = await hashPassword(input.password);

  return db.transaction(async (tx) => {
    await tx.execute(sql`SELECT pg_advisory_xact_lock(${BOOTSTRAP_ADVISORY_LOCK_KEY})`);

    const [role] = await tx
      .select()
      .from(centralSchema.centralRoles)
      .where(eq(centralSchema.centralRoles.roleKey, 'SUPER_ADMIN'))
      .limit(1);

    if (!role) {
      throw new Error(
        'SUPER_ADMIN role not found in central_roles. Run central migrations first (npm run central:db:migrate).'
      );
    }

    const existingSuperAdmins = await tx
      .select({ id: centralSchema.centralAdminUsers.id })
      .from(centralSchema.centralAdminUsers)
      .where(eq(centralSchema.centralAdminUsers.roleKey, 'SUPER_ADMIN'))
      .limit(1);

    if (existingSuperAdmins.length > 0) {
      throw new Error(
        'Bootstrap refused: an initial SUPER_ADMIN account already exists. Use authorized SUPER_ADMIN user management to provision additional administrators.'
      );
    }

    const [created] = await tx
      .insert(centralSchema.centralAdminUsers)
      .values({
        email,
        fullName,
        passwordHash,
        roleKey: 'SUPER_ADMIN',
        department: 'Executive & Engineering',
      })
      .returning({
        id: centralSchema.centralAdminUsers.id,
        email: centralSchema.centralAdminUsers.email,
      });

    if (!created) {
      throw new Error('Failed to insert initial SUPER_ADMIN account');
    }

    await tx.insert(centralSchema.centralAuditLogs).values({
      actorAdminId: created.id,
      actorEmail: created.email,
      actorRoleKey: 'SUPER_ADMIN',
      action: 'CENTRAL_BOOTSTRAP_SUPER_ADMIN',
      resourceType: 'central_admin_user',
      resourceId: created.id,
      outcome: 'SUCCESS',
      metadata: { source: 'cli_bootstrap' },
    });

    return {
      id: created.id,
      email: created.email,
      roleKey: 'SUPER_ADMIN',
    };
  });
}

async function main(): Promise<void> {
  assertNoCliPasswordArg(process.argv);

  const email = (readArg('--email') || process.env.CENTRAL_BOOTSTRAP_EMAIL || '').trim();
  const fullName = (readArg('--name') || process.env.CENTRAL_BOOTSTRAP_NAME || '').trim();
  const password =
    process.env.CENTRAL_BOOTSTRAP_PASSWORD ||
    (await promptMaskedPassword('Enter initial SUPER_ADMIN password (min 12 chars): '));

  const created = await bootstrapInitialSuperAdmin({ email, fullName, password });

  console.log(
    `[CentralBootstrap] Created initial SUPER_ADMIN ${created.email} (${created.id}). Enable TOTP MFA via POST /v1/central/auth/mfa/setup on first login.`
  );
}

if (require.main === module) {
  main()
    .catch((err) => {
      console.error('[CentralBootstrap] Error:', err instanceof Error ? err.message : err);
      process.exitCode = 1;
    })
    .finally(async () => {
      await closeCentralDatabasePool();
    });
}
