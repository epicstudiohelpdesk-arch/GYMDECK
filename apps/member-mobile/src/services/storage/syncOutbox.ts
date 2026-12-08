/**
 * GymDeck Member Mobile - Persistent Offline Sync Outbox (MMKV singleton)
 */

import { FastAppStorage } from './FastAppStorage';
import { createSyncOutbox } from './syncOutboxCore';

export * from './syncOutboxCore';
export const SyncOutbox = createSyncOutbox(FastAppStorage);
