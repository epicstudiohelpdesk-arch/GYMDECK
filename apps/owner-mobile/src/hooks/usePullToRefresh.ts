/**
 * GymDeck Owner Mobile - Shared Real-Time Pull-To-Refresh Hook
 *
 * Coordinates:
 * 1. Immediate React Query cache invalidation for active queries (API + local SQLite)
 * 2. Real-time SyncManager pull/push cycle against the server
 * 3. Re-invalidation of local SQLite queries once remote deltas land
 * 4. Optional page-specific refetch callbacks
 */

import { useCallback, useRef, useState } from 'react';
import { queryClient } from '../services/api/queryClient';
import { syncManager } from '../services/sync';

export type RefreshTask = () => Promise<unknown> | unknown;

export async function refreshAppRealTime(extraTasks: RefreshTask[] = []): Promise<void> {
  const safeExtra = extraTasks.map((fn) =>
    Promise.resolve().then(() => fn()).catch(() => null)
  );

  // Start server sync + immediate active query invalidation + page tasks in parallel
  const syncPromise = syncManager.synchronize('pull-to-refresh').catch(() => null);
  const immediateInvalidate = queryClient
    .invalidateQueries({ refetchType: 'active' })
    .catch(() => null);

  await Promise.allSettled([syncPromise, immediateInvalidate, ...safeExtra]);

  // Re-invalidate active queries after sync completes so local SQLite hooks reflect newly pulled rows
  await queryClient
    .invalidateQueries({ refetchType: 'active' })
    .catch(() => null);
}

export function usePullToRefresh(extraTasks: RefreshTask[] = []) {
  const [refreshing, setRefreshing] = useState(false);
  const isRefreshingRef = useRef(false);
  const extraTasksRef = useRef(extraTasks);
  extraTasksRef.current = extraTasks;

  const onRefresh = useCallback(async () => {
    if (isRefreshingRef.current) return;
    isRefreshingRef.current = true;
    setRefreshing(true);
    try {
      await refreshAppRealTime(extraTasksRef.current);
    } finally {
      isRefreshingRef.current = false;
      setRefreshing(false);
    }
  }, []);

  return { refreshing, onRefresh };
}
