/**
 * Live Cross-Process E2E Harness:
 * PostgreSQL 17 + Node Central HTTP Server + Rust `cargo test --test central_e2e_harness`
 */

import * as crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import http from 'node:http';
import express from 'express';
import { eq } from 'drizzle-orm';
import { resetCentralConfigCache } from '../shared/central-config';
import { closeCentralDatabasePool, getCentralDatabase } from '../shared/central-database';
import { runCentralMigrations } from '../shared/central-database/migrate';
import * as centralSchema from '../shared/central-database/schema';
import { errorHandler } from '../gateway/src/middleware/errorHandler';
import centralRouter from '../gateway/src/routes/central';

async function main() {
  const adminUrl = process.env.CENTRAL_TEST_ADMIN_URL!;
  const appUrl = process.env.CENTRAL_TEST_APP_URL!;

  const kp = crypto.generateKeyPairSync('ed25519', {
    publicKeyEncoding: { type: 'spki', format: 'pem' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  });

  process.env.CENTRAL_JWT_SECRET = 'test-central-jwt-secret-must-be-at-least-32-chars';
  process.env.CENTRAL_TELEMETRY_INGEST_KEY = 'test-enroll-key-d1012-must-be-long';
  process.env.CENTRAL_DISTRIBUTION_ED25519_KID = 'e2e-k1';
  process.env.CENTRAL_DISTRIBUTION_ED25519_PRIVATE_KEY = kp.privateKey;
  process.env.CENTRAL_DATABASE_URL = adminUrl;
  resetCentralConfigCache();

  await runCentralMigrations();
  await closeCentralDatabasePool();

  process.env.CENTRAL_DATABASE_URL = appUrl;
  resetCentralConfigCache();
  const db = getCentralDatabase();

  const [appRow] = await db
    .select()
    .from(centralSchema.centralApplications)
    .where(eq(centralSchema.centralApplications.applicationKey, 'DESKTOP'))
    .limit(1);

  await db.insert(centralSchema.centralInstallations).values({
    installationId: 'inst-rust-e2e-001',
    applicationId: appRow!.id,
    applicationKey: 'DESKTOP',
    platform: 'WINDOWS',
    appVersion: '2.4.0',
    distributionChannel: 'DIRECT',
    releaseTrack: 'STABLE',
    status: 'ACTIVE',
    isTestInstallation: false,
  });

  await db.insert(centralSchema.centralDistributionSigningKeys).values({
    kid: 'e2e-k1',
    algorithm: 'Ed25519',
    publicKeyPem: kp.publicKey,
    status: 'ACTIVE',
  });

  const app = express();
  app.use(express.json());
  app.use('/v1/central', centralRouter);
  app.use(errorHandler);

  const server = http.createServer(app);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  const port = (server.address() as { port: number }).port;
  const baseUrl = `http://127.0.0.1:${port}`;

  try {
    execFileSync(
      'cargo',
      ['test', '--test', 'central_e2e_harness', '--', '--nocapture'],
      {
        cwd: '/Users/subhamdas/Documents/GYMDECK-main/src-tauri',
        stdio: 'inherit',
        env: {
          ...process.env,
          CENTRAL_E2E_BASE_URL: baseUrl,
          CENTRAL_E2E_ENROLL_KEY: 'test-enroll-key-d1012-must-be-long',
        },
      }
    );
  } finally {
    await new Promise<void>((resolve) => server.close(() => resolve()));
    await closeCentralDatabasePool();
  }
}

main().catch((err) => {
  console.error('❌ E2E harness failed:', err);
  process.exit(1);
});
