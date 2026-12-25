import type { UseQueryResult } from '@tanstack/react-query';
import type { ReactNode } from 'react';

import { Button } from '../Button';
import { StatePanel } from '../StatePanel';
import styles from './QueryState.module.css';

interface QueryStateProps<T> {
  query: UseQueryResult<T>;
  /** What is being read, "Lecture du catalogue…". */
  loading: string;
  children: (data: T) => ReactNode;
}

/** Shows data once read; meanwhile, or when it fails, says so. */
export const QueryState = <T,>({
  query,
  loading,
  children,
}: QueryStateProps<T>) => {
  if (query.data !== undefined) {
    return children(query.data);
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
