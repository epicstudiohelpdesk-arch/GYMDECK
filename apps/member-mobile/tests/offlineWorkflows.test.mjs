import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import {
  createMemoryOutboxStore,
  createSyncOutbox,
} from '../src/services/storage/syncOutboxCore.ts';

test('outbox transitions to permanent_failure after max retries while keeping payload safely queued', async () => {
  const store = createMemoryOutboxStore();
  const outbox = createSyncOutbox(store);
  const item = outbox.enqueue('nutrition', { totalCalories: 420 }, 'm_retry_cap');

  let t = 10_000;
  for (let i = 0; i < 5; i++) {
    const res = await outbox.flushPending(
      async () => ({ acknowledged: false, error: '500 Internal Server Error' }),
      t
    );
    assert.equal(res.failed, 1);
    const cur = outbox.getAll().find((x) => x.id === item.id);
    t = (cur?.nextRetryAt ?? t) + 1;
  }

  const finalItem = outbox.getAll().find((x) => x.id === item.id);
  assert.equal(finalItem?.status, 'permanent_failure');
  assert.equal(finalItem?.attempts, 5);
  assert.equal(outbox.getEligible(t).length, 0);
});

test('ambiguous payment response transitions immediately to requires_reconciliation without retry', async () => {
  const store = createMemoryOutboxStore();
  const outbox = createSyncOutbox(store);
  const pay = outbox.enqueue('payment_proof', { ref: 'UTR999', amount: 2500 }, 'pay_ambig');

  const res = await outbox.flushPending(async () => ({
    acknowledged: false,
    ambiguous: true,
    error: 'Gateway timeout after submit',
  }));

  assert.equal(res.reconciliation, 1);
  assert.equal(res.synced, 0);
  const stored = outbox.getAll().find((x) => x.id === pay.id);
  assert.equal(stored?.status, 'requires_reconciliation');
  assert.equal(outbox.getEligible(Date.now() + 999_999).length, 0);
});

test('workout draft persistence, restoration, and cleanup contract are wired in opengym-session', () => {
  const src = fs.readFileSync(
    path.resolve(import.meta.dirname, '../app/details/opengym-session.tsx'),
    'utf8'
  );
  assert.match(src, /opengym_active_draft_v1/);
  assert.match(src, /FastAppStorage\.setString/);
  assert.match(src, /FastAppStorage\.removeItem\('opengym_active_draft_v1'\)/);
  assert.match(src, /SyncOutbox\.enqueue\('workout'/);
});

test('transformation media service uses async File.copy, dynamic document reconstruction, and delete cleanup', () => {
  const src = fs.readFileSync(
    path.resolve(import.meta.dirname, '../src/services/media/TransformationMediaService.ts'),
    'utf8'
  );
  assert.match(src, /async persistAsset/);
  assert.match(src, /await srcFile\.copy\(destFile\)/);
  assert.match(src, /new Directory\(Paths\.document,\s*DIR_NAME\)/);
  assert.match(src, /file\.delete\(\)/);
  assert.match(src, /isPrivate:\s*true/);
  assert.match(src, /cleanupOrphans\(\)/);
});

test('body map anatomy maps all 14 muscle groups to exercises', () => {
  const engineSrc = fs.readFileSync(
    path.resolve(import.meta.dirname, '../src/services/gymmane/gymManeEngine.ts'),
    'utf8'
  );
  const componentSrc = fs.readFileSync(
    path.resolve(import.meta.dirname, '../src/components/AnatomicalBodyMap.tsx'),
    'utf8'
  );
  const svgKeys = [...componentSrc.matchAll(/^\s*([a-z]+):\s*'([^']+)',/gm)].map(
    (m) => m[2]
  );
  assert.equal(svgKeys.length, 14);
  for (const muscle of svgKeys) {
    assert.ok(
      engineSrc.includes(`'${muscle}'`) || engineSrc.includes(`${muscle}:`),
      `Missing muscle mapping for ${muscle}`
    );
  }
});
