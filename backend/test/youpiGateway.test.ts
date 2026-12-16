/**
 * GymDeck YouPI-PG Payment Gateway — Automated Unit Tests
 */

import assert from 'node:assert/strict';
import * as crypto from 'node:crypto';
import { config } from '../shared/config';
import {
  formatPaiseToRupees,
  verifyYoupiWebhookSignature,
  youpiGatewayService,
} from '../services/payments/youpiGatewayService';

async function run(): Promise<void> {
  console.log('🧪 Running GymDeck YouPI-PG Gateway Tests...');

  // 1. Integer minor unit (paise) -> rupees string formatting
  assert.equal(formatPaiseToRupees(49900), '499.00');
  assert.equal(formatPaiseToRupees(105), '1.05');
  assert.equal(formatPaiseToRupees(0), '0.00');

  // 2. Constant-time HMAC-SHA256 webhook verification (sha256=<hex>)
  const secret = 'youpi_test_webhook_secret_32_chars';
  const rawBody = JSON.stringify({
    event: 'RECONCILED',
    paymentId: 'pay_test_001',
    settlementState: 'RECONCILED',
    amountPaise: '49900',
  });
  const validSig = `sha256=${crypto.createHmac('sha256', secret).update(rawBody).digest('hex')}`;

  assert.equal(verifyYoupiWebhookSignature(rawBody, validSig, secret), true);
  assert.equal(verifyYoupiWebhookSignature(rawBody, 'sha256=deadbeef', secret), false);
  assert.equal(verifyYoupiWebhookSignature(rawBody, undefined, secret), false);
  assert.equal(verifyYoupiWebhookSignature(`${rawBody} `, validSig, secret), false);

  // 3. Gateway health in explicit mock mode (independent of local .env)
  const prevEnabled = config.YOUPI_ENABLED;
  const prevMode = config.YOUPI_MODE;
  try {
    config.YOUPI_ENABLED = true;
    config.YOUPI_MODE = 'mock';
    const health = await youpiGatewayService.testGatewayHealth();
    assert.equal(health.isMock, true);
    assert.equal(health.reachable, true);
  } finally {
    config.YOUPI_ENABLED = prevEnabled;
    config.YOUPI_MODE = prevMode;
  }

  console.log('✅ All GymDeck YouPI-PG Gateway tests passed!');
}

run().catch((err) => {
  console.error('❌ YouPI-PG Gateway test failed:', err);
  process.exit(1);
});
