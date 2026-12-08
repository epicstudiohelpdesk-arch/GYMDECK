import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createMemoryOutboxStore,
  createSyncOutbox,
} from '../src/services/storage/syncOutboxCore.ts';

test('enqueue, deduplicate, and persist across restarts', () => {
  const store = createMemoryOutboxStore();
  const outbox1 = createSyncOutbox(store);

  const a = outbox1.enqueue('workout', { id: 'w1', totalVolume: 2400 }, 'w1');
  const dup = outbox1.enqueue('workout', { id: 'w1', totalVolume: 2400 }, 'w1');

  assert.equal(a.id, dup.id);
  assert.equal(outbox1.getPendingCount(), 1);

  const outbox2 = createSyncOutbox(store);
  assert.equal(outbox2.getPendingCount(), 1);
  assert.equal(outbox2.getPending()[0].idempotencyKey, 'w1');
});

test('never marks item synced without explicit server acknowledgment', async () => {
  const store = createMemoryOutboxStore();
  const outbox = createSyncOutbox(store);
  outbox.enqueue('nutrition', { calories: 550 }, 'meal_1');

  const res = await outbox.flushPending(
    async () => ({ acknowledged: false, error: '503 Service Unavailable' }),
    1000
  );

  assert.equal(res.synced, 0);
  assert.equal(res.failed, 1);
  const item = outbox.getPending()[0];
  assert.equal(item.status, 'retryable_failure');
  assert.equal(item.attempts, 1);
  assert.equal(item.nextRetryAt, 1000 + 2000);
  assert.equal(outbox.getEligible(2000).length, 0);
  assert.equal(outbox.getEligible(3000).length, 1);

  const res2 = await outbox.flushPending(async () => ({ acknowledged: true }), 3000);
  assert.equal(res2.synced, 1);
  assert.equal(outbox.getPendingCount(), 0);
});

test('recovers interrupted processing items and guards ambiguous payment proofs', async () => {
  const store = createMemoryOutboxStore();
  const outbox = createSyncOutbox(store);
  const w = outbox.enqueue('workout', { volume: 1000 }, 'w_crash');
  const p = outbox.enqueue('payment_proof', { ref: 'UTR123', amount: 1500 }, 'pay_1');

  outbox.markProcessing(w.id);
  outbox.markProcessing(p.id);

  const recovered = outbox.recoverInterrupted();
  assert.equal(recovered, 2);

  const items = outbox.getAll();
  assert.equal(items.find((i) => i.id === w.id)?.status, 'pending');
  assert.equal(items.find((i) => i.id === p.id)?.status, 'requires_reconciliation');

  assert.equal(
    outbox.getEligible().some((i) => i.id === p.id),
    false
  );
});
