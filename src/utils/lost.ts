import {
  notifyManager,
  useQueryClient,
  type Query,
  type QueryClient,
} from '@tanstack/react-query';
import { useEffect, useSyncExternalStore } from 'react';

/** Milliseconds between two tries of what could not be read again. */
const RETRY = 5_000;

/** Known, but its last reading failed or waits for the network. */
const isStuck = ({ state }: Query) =>
  state.data !== undefined &&
  (state.status === 'error' || state.fetchStatus === 'paused');

const lostSince = (queryClient: QueryClient): number | null => {
  const active = queryClient
    .getQueryCache()
    .getAll()
    .filter((query) => query.isActive());
  // Such a page dates what it shows itself.
  if (active.some(({ meta, state }) => meta?.saysLost && state.data)) {
    return null;
  }
  const stuck = active.filter(isStuck);
  return stuck.length === 0
    ? null
    : Math.min(...stuck.map(({ state }) => state.dataUpdatedAt));
};

/**
 * When the oldest thing shown was read, once it can no longer be read again;
 * null while all goes well. Until then, it keeps trying.
 */
export const useLostSince = (): number | null => {
  const queryClient = useQueryClient();
  const since = useSyncExternalStore(
    (notify) =>
      queryClient.getQueryCache().subscribe(notifyManager.batchCalls(notify)),
    () => lostSince(queryClient),
  );
  const isLost = since !== null;
  useEffect(() => {
    if (!isLost) {
      return;
    }
    const timer = window.setInterval(
      () =>
        void queryClient.refetchQueries({
          type: 'active',
          predicate: (query) =>
            isStuck(query) && query.state.fetchStatus === 'idle',
        }),
      RETRY,
    );
    return () => window.clearInterval(timer);
  }, [isLost, queryClient]);
  return since;
};
