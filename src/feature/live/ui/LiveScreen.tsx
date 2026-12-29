import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';

import { isOwnEvent } from '../model/live.format';
import { defaultView, diversOf, type LiveView } from '../model/live.view';
import { useLive, useLiveAction } from '../services/live.api';
import { CloseButton } from './CloseButton';
import { DiverPanel } from './DiverPanel';
import { Journal } from './Journal';
import { LiveLayout } from './LiveLayout';
import { LiveMenu } from './LiveMenu';
import styles from './LiveScreen.module.css';
import { PvControl } from './Pv';
import { TeamSummary } from './TeamSummary';

import { useAuthUser } from '@/feature/auth';
import { diveQuery, Watchers } from '@/feature/dive';
import { PageBody, PageHeader, QueryState } from '@/ui';
import { COMPACT, PHONE, useMediaQuery } from '@/utils/media';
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
  const isPhone = useMediaQuery(PHONE);
  const isCompact = useMediaQuery(COMPACT);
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
      hasPvBelow={large && isPhone}
    />
  );

  return (
    <LiveLayout
      live={live}
      dock={
        own || live.access.manage ? (
          <>
            {own && shown === 'moi' && isPhone ? (
              <OwnPv diveId={id} member={own} isLost={isLost} />
            ) : null}
            {own ? <ViewSwitch view={shown} onView={onView} /> : null}
            {live.access.manage ? (
              <LiveMenu live={live} isLost={isLost} hasClose={isCompact} />
            ) : null}
          </>
        ) : null
      }
      after={
        live.access.manage && !isCompact ? (
          <CloseButton id={id} objective={live.objective} isLost={isLost} />
        ) : null
      }
      lostSince={isLost ? receivedAt : null}
      lostNote="Les commandes reviendront avec elle."
      only={shown === 'moi' && own ? panel(own, true) : null}
      panel={(member) => panel(member)}
      aside={
        <>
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
          <Journal
            events={live.events.map((event) => ({
              ...event,
              isOwn: isOwnEvent(event),
            }))}
          />
          <Watchers dive={live} />
        </>
      }
    />
  );
};

/** One's own wounds, wherever the page is: noted with the thumb. */
const OwnPv = ({
  diveId,
  member,
  isLost,
}: {
  diveId: string;
  member: LiveMember;
  isLost: boolean;
}) => {
  const { act, error } = useLiveAction(diveId);
  return (
    <>
      {error ? (
        <p className={styles.refused} role="alert">
          {error}
        </p>
      ) : null}
      <div className={styles.ownPv}>
        <PvControl member={member} disabled={isLost} compact onAct={act} />
      </div>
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
