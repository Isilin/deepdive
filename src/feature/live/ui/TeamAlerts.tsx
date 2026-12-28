import { shownName } from '../model/live.format';
import { liveAlerts, NAMED } from '../model/live.view';
import styles from './TeamAlerts.module.css';

import type { LiveMember } from '@server/feature/live/live.schema';

interface TeamAlertsProps {
  members: ReadonlyArray<LiveMember>;
  /** Leads to their panel. Absent: it is not on the page. */
  onOpen?: (dreadcastId: string) => void;
}

/** What cannot wait, beside the clock. Its room is kept: nothing moves. */
export const TeamAlerts = ({ members, onOpen }: TeamAlertsProps) => (
  <span className={styles.alerts}>
    {liveAlerts(members).map(({ tone, label, members: concerned }) => {
      const more = concerned.length - NAMED;
      return (
        <span key={tone} className={styles.alert} data-tone={tone}>
          <span className={styles.label}>{label} :</span>
          {concerned.slice(0, NAMED).map((member) => {
            const name = shownName(member);
            return onOpen ? (
              <button
                key={member.dreadcastId}
                type="button"
                aria-label={`${label}, voir ${name}`}
                onClick={() => onOpen(member.dreadcastId)}
              >
                <span>{name}</span>
              </button>
            ) : (
              <span key={member.dreadcastId} className={styles.name}>
                {name}
              </span>
            );
          })}
          {more > 0 ? <span className={styles.label}>+{more}</span> : null}
        </span>
      );
    })}
  </span>
);
