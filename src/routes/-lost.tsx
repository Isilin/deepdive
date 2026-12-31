import styles from './-lost.module.css';

import { formatHour } from '@/feature/dive';
import { useLostSince } from '@/utils/lost';

/** What is shown may no longer be true: said on any page, over it. */
export const LostNotice = () => {
  const since = useLostSince();
  return (
    <output>
      {since === null ? null : (
        <span className={styles.lost}>
          <b>Connexion perdue.</b> Voici l’état reçu à{' '}
          {formatHour(new Date(since).toISOString())}.
        </span>
      )}
    </output>
  );
};
