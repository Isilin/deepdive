import { alertName, liveAlerts, NAMED } from '../model/live.view';
import styles from './TeamAlerts.module.css';

import type { LiveMember } from '@server/feature/live/live.schema';

interface TeamAlertsProps {
  members: ReadonlyArray<LiveMember>;
  /** The diver who reads. */
  ownId?: string;
  /** Leads to their panel. */
  onOpen: (dreadcastId: string) => void;
}

/** What cannot wait, beside the clock. Its room is kept: nothing moves. */
export const TeamAlerts = ({ members, ownId, onOpen }: TeamAlertsProps) => (
  <span className={styles.alerts}>
    {liveAlerts(members).map(({ tone, label, members: concerned }) => {
      const more = concerned.length - NAMED;
      return (
        <span key={tone} className={styles.alert} data-tone={tone}>
          <span className={styles.label}>{label} :</span>
          {concerned.slice(0, NAMED).map((member) => {
            const isOwn = member.dreadcastId === ownId;
            const shown = alertName(member, ownId);
            // The voice channel knows the player by name.
            const player = isOwn || !member.persona ? null : member.name;
            const name = player ? `${shown} (${player})` : shown;
            return (
              <button
                key={member.dreadcastId}
                type="button"
                title={name}
                aria-label={`${label}, voir ${isOwn ? 'votre panneau' : name}`}
                onClick={() => onOpen(member.dreadcastId)}
              >
                <span>{shown}</span>
                {player ? (
                  <span className={styles.player}>({player})</span>
                ) : null}
              </button>
            );
          })}
          {more > 0 ? <span className={styles.label}>+{more}</span> : null}
        </span>
      );
    })}
  </span>
);
