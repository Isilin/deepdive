import { formatElapsed } from '../model/live.format';
import type { FollowedDive } from '../services/live.api';
import styles from './Timer.module.css';
import { useNow } from './useNow';

import { formatHour } from '@/feature/dive';

/** Time since the start, and the hour it is, on the clock of the server. */
export const Timer = ({
  live: { startedAt, clockOffset },
}: {
  live: Pick<FollowedDive, 'startedAt' | 'clockOffset'>;
}) => {
  const now = useNow(clockOffset);
  const hour = new Date(now).toISOString();
  return (
    <span className={styles.clock}>
      <span className={styles.timer} role="timer" aria-label="Temps de plongée">
        {formatElapsed(now - Date.parse(startedAt))}
      </span>
      <span className={styles.hour}>
        Il est <time dateTime={hour}>{formatHour(hour)}</time>
      </span>
    </span>
  );
};
