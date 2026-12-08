/**
 * Pure TypeScript Sync Outbox Core (platform-agnostic, directly unit-testable in Node).
 */

export type SyncEntity =
  | 'workout'
  | 'nutrition'
  | 'measurement'
  | 'profile'
  | 'payment_proof';

export type SyncOperationStatus =
  | 'pending'
  | 'processing'
  | 'synced'
  | 'retryable_failure'
  | 'permanent_failure'
  | 'requires_reconciliation';

export interface SyncOutboxItem {
  id: string;
  idempotencyKey: string;
  entity: SyncEntity;
  payloadVersion: number;
  payload: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
  attempts: number;
  nextRetryAt?: number;
  status: SyncOperationStatus;
  lastError?: string;
}

export interface SyncExecutionResult {
  acknowledged: boolean;
  permanent?: boolean;
  ambiguous?: boolean;
  error?: string;
}

export interface OutboxBackingStore {
  getString(key: string): string | null | undefined;
  setString(key: string, val: string): void;
}

const OUTBOX_KEY = 'gymdeck_sync_outbox_v1';
const MAX_RETRIES = 5;
const BASE_BACKOFF_MS = 2_000;
const MAX_BACKOFF_MS = 300_000;

export function createMemoryOutboxStore(): OutboxBackingStore {
  const map = new Map<string, string>();
  return {
    getString: (k) => map.get(k) ?? null,
    setString: (k, v) => map.set(k, v),
  };
}

export function createSyncOutbox(store: OutboxBackingStore) {
  function readOutbox(): SyncOutboxItem[] {
    const raw = store.getString(OUTBOX_KEY);
    if (!raw) return [];
    try {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function writeOutbox(items: SyncOutboxItem[]) {
    store.setString(OUTBOX_KEY, JSON.stringify(items));
  }

  return {
    getAll: (): SyncOutboxItem[] => readOutbox(),
    getPending: (): SyncOutboxItem[] =>
      readOutbox().filter((i) => i.status !== 'synced'),
    getPendingCount(): number {
      return this.getPending().length;
    },
    getEligible(now = Date.now()): SyncOutboxItem[] {
      return readOutbox().filter((i) => {
        if (i.status === 'pending') return true;
        if (i.status === 'retryable_failure') {
          return (i.nextRetryAt ?? 0) <= now;
        }
        return false;
      });
    },
    enqueue(
      entity: SyncEntity,
      payload: Record<string, unknown>,
      idempotencyKey?: string
    ): SyncOutboxItem {
      const items = readOutbox();
      const key =
        idempotencyKey ||
        `${entity}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;

      const duplicate = items.find(
        (i) => i.entity === entity && i.idempotencyKey === key
      );
      if (duplicate) return duplicate;

      const nowIso = new Date().toISOString();
      const item: SyncOutboxItem = {
        id: `sync_${key}`,
        idempotencyKey: key,
        entity,
        payloadVersion: 1,
        payload,
        createdAt: nowIso,
        updatedAt: nowIso,
        attempts: 0,
        status: 'pending',
      };
      writeOutbox([item, ...items]);
      return item;
    },
    recoverInterrupted(): number {
      let recovered = 0;
      const nowIso = new Date().toISOString();
      const updated = readOutbox().map((item) => {
        if (item.status !== 'processing') return item;
        recovered += 1;
        return {
          ...item,
          status:
            item.entity === 'payment_proof'
              ? ('requires_reconciliation' as const)
              : ('pending' as const),
          updatedAt: nowIso,
          lastError:
            item.entity === 'payment_proof'
              ? 'Payment submission interrupted; manual verification required before retry'
              : 'Recovered from interrupted sync session',
        };
      });
      if (recovered > 0) writeOutbox(updated);
      return recovered;
    },
    markProcessing(id: string) {
      const nowIso = new Date().toISOString();
      writeOutbox(
        readOutbox().map((i) =>
          i.id === id ? { ...i, status: 'processing', updatedAt: nowIso } : i
        )
      );
    },
    markSynced(id: string) {
      const nowIso = new Date().toISOString();
      writeOutbox(
        readOutbox().map((i) =>
          i.id === id
            ? { ...i, status: 'synced', updatedAt: nowIso, lastError: undefined }
            : i
        )
      );
    },
    markFailure(
      id: string,
      error: string,
      opts?: { permanent?: boolean; ambiguous?: boolean; nowMs?: number }
    ) {
      const now = opts?.nowMs ?? Date.now();
      const nowIso = new Date(now).toISOString();
      writeOutbox(
        readOutbox().map((i) => {
          if (i.id !== id) return i;
          const nextAttempts = i.attempts + 1;
          let status: SyncOperationStatus;
          if (opts?.ambiguous && i.entity === 'payment_proof') {
            status = 'requires_reconciliation';
          } else if (opts?.permanent || nextAttempts >= MAX_RETRIES) {
            status = 'permanent_failure';
          } else {
            status = 'retryable_failure';
          }
          const backoffMs = Math.min(
            MAX_BACKOFF_MS,
            BASE_BACKOFF_MS * Math.pow(2, nextAttempts - 1)
          );
          return {
            ...i,
            attempts: nextAttempts,
            status,
            nextRetryAt: status === 'retryable_failure' ? now + backoffMs : undefined,
            updatedAt: nowIso,
            lastError: error,
          };
        })
      );
    },
    markFailed(id: string, error: string) {
      this.markFailure(id, error);
    },
    async flushPending(
      executor: (item: SyncOutboxItem) => Promise<SyncExecutionResult>,
      now = Date.now()
    ): Promise<{ synced: number; failed: number; reconciliation: number }> {
      let synced = 0;
      let failed = 0;
      let reconciliation = 0;

      for (const item of this.getEligible(now)) {
        this.markProcessing(item.id);
        try {
          const res = await executor(item);
          if (res.acknowledged === true) {
            this.markSynced(item.id);
            synced += 1;
          } else {
            this.markFailure(
              item.id,
              res.error || 'Authoritative server acknowledgment missing',
              { permanent: res.permanent, ambiguous: res.ambiguous, nowMs: now }
            );
            if (res.ambiguous && item.entity === 'payment_proof') {
              reconciliation += 1;
            } else {
              failed += 1;
            }
          }
        } catch (err) {
          this.markFailure(
            item.id,
            err instanceof Error ? err.message : 'Network failure',
            { ambiguous: item.entity === 'payment_proof', nowMs: now }
          );
          if (item.entity === 'payment_proof') reconciliation += 1;
          else failed += 1;
        }
      }

      return { synced, failed, reconciliation };
    },
  };
}
