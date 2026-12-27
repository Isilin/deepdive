import type { ReactNode } from 'react';

import { shownName } from '../model/live.format';
import { diversOf } from '../model/live.view';
import type { FollowedDive } from '../services/live.api';
import { panelId } from './DiverPanel';
import styles from './LiveScreen.module.css';
import { PvBadge } from './Pv';
import { Timer } from './Timer';

import { formatHour } from '@/feature/dive';
import { PageBody, PageHeader, StatePanel } from '@/ui';
import type { LiveMember } from '@server/feature/live/live.schema';

interface LiveLayoutProps {
  live: Pick<FollowedDive, 'name' | 'startedAt' | 'clockOffset' | 'members'>;
  subtitle: string;
  /** Before the clock, then after it. */
  before?: ReactNode;
  after?: ReactNode;
  /** When the state shown was received, once the connection is lost. */
  lostSince: number | null;
  /** What becomes of the page then. */
  lostNote: string;
  /** One panel instead of the whole team. */
  only?: ReactNode;
  panel: (member: LiveMember) => ReactNode;
  aside: ReactNode;
  /** No menu of the app above it on a phone. */
  isPublic?: boolean;
}

/** The dive under way: clock and state of the team stay in sight. */
export const LiveLayout = ({
  live,
  subtitle,
  before,
  after,
  lostSince,
  lostNote,
  only,
  panel,
  aside,
  isPublic = false,
}: LiveLayoutProps) => {
  const divers = diversOf(live);
  return (
    <>
      <div className={styles.top}>
        <PageHeader
          title={live.name}
          subtitle={subtitle}
          actions={
            <div className={styles.actions}>
              {before}
              <span className={styles.wide}>
                <Timer live={live} />
              </span>
              {after}
            </div>
          }
        />
        <div className={styles.bar} data-public={isPublic}>
          <div className={styles.narrow}>
            <Timer live={live} />
            <TeamBar members={divers} isLinked={!only} />
          </div>
          <output>
            {lostSince === null ? null : (
              <span className={styles.lost}>
                <b>Connexion perdue.</b> Voici l’état reçu à{' '}
                {formatHour(new Date(lostSince).toISOString())}. {lostNote}
              </span>
            )}
          </output>
        </div>
      </div>
      <PageBody>
        <div className={styles.screen}>
          {only ? (
            <div className={styles.own}>{only}</div>
          ) : divers.length > 0 ? (
            <div className={styles.team}>{divers.map(panel)}</div>
          ) : (
            <StatePanel title="Personne dans la Matrice">
              <p>
                {live.members.length > 0
                  ? 'L’équipe ne compte que des opérateurs.'
                  : 'Il n’y a plus personne dans l’équipe.'}
              </p>
            </StatePanel>
          )}
          <div className={styles.aside}>{aside}</div>
        </div>
      </PageBody>
    </>
  );
};

/** The team at the top of a phone, whatever is being read below. */
const TeamBar = ({
  members,
  isLinked,
}: {
  members: ReadonlyArray<LiveMember>;
  /** Their panels are on the page: a press leads there. */
  isLinked: boolean;
}) => (
  <ul className={styles.teamBar} aria-label="État de l’équipe">
    {members.map((member) => {
      const { dreadcastId, pv } = member;
      const state = (
        <>
          <span>{shownName(member)}</span>
          <PvBadge pv={pv} compact />
        </>
      );
      return (
        <li key={dreadcastId}>
          {isLinked ? (
            <button
              type="button"
              onClick={() =>
                document.getElementById(panelId(dreadcastId))?.scrollIntoView()
              }
            >
              {state}
            </button>
          ) : (
            state
          )}
        </li>
      );
    })}
  </ul>
);
