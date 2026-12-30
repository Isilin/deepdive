import { hashKey, useQueryClient, type QueryKey } from '@tanstack/react-query';
import { useEffect, useEffectEvent } from 'react';

/**
 * Keeps a query fresh while its tab is hidden, for what is read on the tab
 * itself. The refetchInterval of a query stops there, and so does its retry.
 * A worker keeps the time: after a few minutes, the browser only wakes the
 * timers of a hidden page once a minute.
 */
export const useHiddenRefresh = (
  queryKey: QueryKey,
  /** Milliseconds between two readings. */
  every: number,
  isEnabled = true,
) => {
  const queryClient = useQueryClient();
  const refresh = useEffectEvent(() => {
    const state = queryClient.getQueryState(queryKey);
    // A slow answer is awaited; a retry paused by the hidden tab is not.
    if (state && state.fetchStatus !== 'fetching') {
      void queryClient.refetchQueries({ queryKey, exact: true });
    }
  });
  const key = hashKey(queryKey);

  useEffect(() => {
    if (!isEnabled) {
      return;
    }
    let ticker: Worker | null = null;
    const stop = () => {
      ticker?.terminate();
      ticker = null;
    };
    const follow = () => {
      stop();
      if (document.hidden) {
        ticker = new Worker(new URL('./ticker.worker.ts', import.meta.url), {
          type: 'module',
        });
        ticker.addEventListener('message', () => refresh());
        ticker.postMessage(every);
      }
    };
    follow();
    document.addEventListener('visibilitychange', follow);
    return () => {
      document.removeEventListener('visibilitychange', follow);
      stop();
    };
  }, [key, every, isEnabled]);
};
