/**
 * GymDeck Member Mobile - Offline-First Synchronization Coordinator
 * Coordinates NetInfo connectivity events and AppState foreground transitions
 * with SyncOutbox crash recovery and explicit server acknowledgment rules.
 */

import { AppState, type AppStateStatus } from 'react-native';
import NetInfo from '@react-native-community/netinfo';
import {
  SyncOutbox,
  type SyncExecutionResult,
  type SyncOutboxItem,
} from '../storage/syncOutbox';
import { Logger } from '../../observability';

export type SyncExecutor = (item: SyncOutboxItem) => Promise<SyncExecutionResult>;

const defaultUnavailableExecutor: SyncExecutor = async (item) => ({
  acknowledged: false,
  ambiguous: item.entity === 'payment_proof' ? false : undefined,
  error: 'Backend synchronization endpoint not attached; retaining local queue',
});

class SyncCoordinatorImpl {
  private started = false;
  private isOnline = true;
  private isSyncing = false;
  private unsubNetInfo: (() => void) | null = null;
  private appStateSub: { remove: () => void } | null = null;
  private executor: SyncExecutor = defaultUnavailableExecutor;

  setExecutor(fn: SyncExecutor) {
    this.executor = fn;
  }

  start() {
    if (this.started) return;
    this.started = true;

    const recovered = SyncOutbox.recoverInterrupted();
    if (recovered > 0) {
      Logger.info(`[SyncCoordinator] Recovered ${recovered} interrupted sync item(s).`);
    }

    this.unsubNetInfo = NetInfo.addEventListener((state) => {
      const reachable = Boolean(state.isConnected) && state.isInternetReachable !== false;
      const becameOnline = !this.isOnline && reachable;
      this.isOnline = reachable;
      if (becameOnline && SyncOutbox.getPendingCount() > 0) {
        void this.syncNow();
      }
    });

    this.appStateSub = AppState.addEventListener('change', (nextState: AppStateStatus) => {
      if (nextState === 'active' && this.isOnline && SyncOutbox.getPendingCount() > 0) {
        void this.syncNow();
      }
    });
  }

  stop() {
    this.unsubNetInfo?.();
    this.unsubNetInfo = null;
    this.appStateSub?.remove();
    this.appStateSub = null;
    this.started = false;
  }

  getStatus() {
    return {
      started: this.started,
      isOnline: this.isOnline,
      isSyncing: this.isSyncing,
      pendingCount: SyncOutbox.getPendingCount(),
    };
  }

  async syncNow() {
    if (!this.isOnline || this.isSyncing) return null;
    if (SyncOutbox.getEligible().length === 0) return { synced: 0, failed: 0, reconciliation: 0 };

    this.isSyncing = true;
    try {
      const result = await SyncOutbox.flushPending(this.executor);
      Logger.debug('[SyncCoordinator] Outbox flush completed', result);
      return result;
    } finally {
      this.isSyncing = false;
    }
  }
}

export const SyncCoordinator = new SyncCoordinatorImpl();
