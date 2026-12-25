import { useEffect, useState } from 'react';

import { formatElapsed } from '../model/live.format';
import type { FollowedDive } from '../services/live.api';
import styles from './Timer.module.css';

/** Time since the start, on the clock of the server. */
export const Timer = ({
  live: { startedAt, clockOffset },
}: {
  live: Pick<FollowedDive, 'startedAt' | 'clockOffset'>;
}) => {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    // Oftener than it changes: a second is never skipped.
    const interval = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(interval);
  }, []);
  return (
    <span className={styles.timer} role="timer" aria-label="Temps de plongée">
      {formatElapsed(now + clockOffset - Date.parse(startedAt))}
    </span>
  );
};
