import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';

import { shownName } from '../model/live.format';
import {
  defaultView,
  diversOf,
  teamLine,
  type LiveView,
} from '../model/live.view';
import { useLive } from '../services/live.api';
import { CloseButton } from './CloseButton';
import { DiverPanel, panelId } from './DiverPanel';
import { Journal } from './Journal';
import { LiveMenu } from './LiveMenu';
import styles from './LiveScreen.module.css';
import { PvBadge } from './Pv';
import { TeamSummary } from './TeamSummary';
import { Timer } from './Timer';

import { useAuthUser } from '@/feature/auth';
import { diveQuery, formatHour } from '@/feature/dive';
import { PageBody, PageHeader, QueryState, StatePanel } from '@/ui';
import type { LiveMember } from '@server/feature/live/live.schema';

interface LiveScreenProps {
  id: string;
  /** Known before the dive is read. */
  name: string;
  /** Chosen by the player; otherwise their place decides. */
  view?: LiveView;
  onView: (view: LiveView) => void;
}

/** The dive under way, shared by the whole team. */
export const LiveScreen = ({ id, name, view, onView }: LiveScreenProps) => {
  const user = useAuthUser();
  const queryClient = useQueryClient();
  const { query, live, isLost, receivedAt } = useLive(id);

  // Someone closed the dive, took it back to its preparation or deleted it.
  const isOver = live === null;
  useEffect(() => {
    if (isOver) {
      void queryClient.invalidateQueries({ queryKey: diveQuery(id).queryKey });
    }
  }, [isOver, id, queryClient]);

  if (!live) {
    return (
      <>
        <PageHeader title={name} />
        <PageBody>
          <QueryState query={query} loading="Lecture de la plongée…">
            {() => null}
          </QueryState>
        </PageBody>
      </>
    );
  }

  const divers = diversOf(live);
  const own = divers.find(
    ({ dreadcastId }) => dreadcastId === user?.dreadcastId,
  );
  const shown = own ? (view ?? defaultView(own)) : 'equipe';
  const others = divers.filter((member) => member !== own);

  const panel = (member: LiveMember, large = false) => (
    <DiverPanel
      key={member.dreadcastId}
      diveId={id}
      member={member}
      isOwn={member === own}
      canAct={member === own || live.access.loadAll}
      canSwap={live.access.loadAll}
      isLost={isLost}
      large={large}
    />
  );

  return (
    <>
      <div className={styles.top}>
        <PageHeader
          title={live.name}
          subtitle={`En cours depuis ${formatHour(live.startedAt)}, ${teamLine(live)}`}
          actions={
            <div className={styles.actions}>
              {own ? <ViewSwitch view={shown} onView={onView} /> : null}
              <span className={styles.wide}>
                <Timer live={live} />
              </span>
              {live.access.manage ? (
                <span className={styles.manage}>
                  <LiveMenu live={live} isLost={isLost} />
                  <CloseButton id={id} isLost={isLost} />
                </span>
              ) : null}
            </div>
          }
        />
        <div className={styles.bar}>
          <div className={styles.narrow}>
            <Timer live={live} />
            <TeamBar members={divers} isLinked={shown === 'equipe'} />
          </div>
          <output>
            {isLost ? (
              <span className={styles.lost}>
                <b>Connexion perdue.</b> Voici l’état reçu à{' '}
                {formatHour(new Date(receivedAt).toISOString())}. Les commandes
                reviendront avec elle.
              </span>
            ) : null}
          </output>
        </div>
      </div>
      <PageBody>
        <div className={styles.screen}>
          {shown === 'moi' && own ? (
            <div className={styles.own}>{panel(own, true)}</div>
          ) : divers.length > 0 ? (
            <div className={styles.team}>
              {divers.map((member) => panel(member))}
            </div>
          ) : (
            <StatePanel title="Personne dans la Matrice">
              <p>
                {live.members.length > 0
                  ? 'L’équipe ne compte que des opérateurs.'
                  : 'Il n’y a plus personne dans l’équipe.'}
              </p>
            </StatePanel>
          )}
          <div className={styles.aside}>
            {shown === 'moi' && others.length > 0 ? (
              <TeamSummary members={others} />
            ) : null}
            {live.objective || live.briefing ? (
              <details className={styles.briefing}>
                <summary>Briefing</summary>
                {live.objective ? <p>{live.objective}</p> : null}
                {live.briefing ? <p>{live.briefing}</p> : null}
              </details>
            ) : null}
            <Journal events={live.events} />
          </div>
        </div>
      </PageBody>
    </>
  );
};

const VIEWS: ReadonlyArray<{ view: LiveView; label: string }> = [
  { view: 'moi', label: 'Mon panneau' },
  { view: 'equipe', label: 'Équipe' },
];

const ViewSwitch = ({
  view: current,
  onView,
}: {
  view: LiveView;
  onView: (view: LiveView) => void;
}) => (
  <fieldset className={styles.views} aria-label="Vue">
    {VIEWS.map(({ view, label }) => (
      <button
        key={view}
        type="button"
        aria-pressed={view === current}
        onClick={() => onView(view)}
      >
        {label}
      </button>
    ))}
  </fieldset>
);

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
