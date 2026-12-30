import type { UseQueryResult } from '@tanstack/react-query';
import { useEffect, useState, type ReactNode } from 'react';

import { Button } from '../Button';
import { StatePanel } from '../StatePanel';
import styles from './QueryState.module.css';

interface QueryStateProps<T> {
  query: UseQueryResult<T>;
  /** What is being read, "Lecture du catalogue…". */
  loading: string;
  children: (data: T) => ReactNode;
}

/** The last line of the style sheet has come. */
const ARRIVAL_MS = 800;

/** Shows data once read; meanwhile, or when it fails, says so. */
export const QueryState = <T,>({
  query,
  loading,
  children,
}: QueryStateProps<T>) => {
  const isRead = query.data !== undefined;
  // It had to be waited for: its lines then come one after the other.
  const [hasWaited] = useState(!isRead);
  const [isSettled, setIsSettled] = useState(false);
  useEffect(() => {
    if (!hasWaited || !isRead) {
      return;
    }
    const timer = window.setTimeout(() => setIsSettled(true), ARRIVAL_MS);
    return () => window.clearTimeout(timer);
  }, [hasWaited, isRead]);

  if (query.data !== undefined) {
    return hasWaited ? (
      <div className={styles.data} data-arriving={!isSettled || undefined}>
        {children(query.data)}
      </div>
    ) : (
      children(query.data)
    );
  }
  if (query.isError) {
    return (
      <StatePanel
        title="Lecture impossible"
        role="alert"
        actions={
          <Button
            variant="primary"
            disabled={query.isFetching}
            onClick={() => void query.refetch()}
          >
            {query.isFetching ? 'Nouvel essai…' : 'Réessayer'}
          </Button>
        }
      >
        <p>{query.error.message}</p>
      </StatePanel>
    );
  }
  return <output className={styles.loading}>{loading}</output>;
};
