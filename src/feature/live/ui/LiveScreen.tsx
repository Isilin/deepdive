import { useQueryClient } from '@tanstack/react-query';
import { useEffect } from 'react';

import { isOwnEvent, shownName, withPersonas } from '../model/live.format';
import { defaultView, diversOf, type LiveView } from '../model/live.view';
import { useLive, useLiveAction } from '../services/live.api';
import { CloseButton } from './CloseButton';
import { DiverPanel, goToPanel } from './DiverPanel';
import { Journal } from './Journal';
import { LiveLayout } from './LiveLayout';
import { LiveMenu } from './LiveMenu';
import styles from './LiveScreen.module.css';
import { PvControl } from './Pv';
import { TeamSummary } from './TeamSummary';
import { useChosenPanel, useKeysChoice, useLiveKeys } from './useLiveKeys';

import { useAuthUser } from '@/feature/auth';
import {
  diveQuery,
  isWatched,
  WatchersDetails,
  watchersLine,
} from '@/feature/dive';
import {
  ErrorText,
  GlossaryNote,
  Note,
  PageBody,
  PageHeader,
  QueryState,
  TextButton,
} from '@/ui';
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
  const keys = useKeysChoice();
  const chosen = useChosenPanel();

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
  const canAct = (member: LiveMember) => member === own || live.access.loadAll;
  /** The keys act on the last panel used, or on one's own. */
  const keyed =
    shown === 'moi'
      ? own
      : (divers.find(
          (member) => member.dreadcastId === chosen && canAct(member),
        ) ?? own);

  const panel = (member: LiveMember, large = false) => (
    <DiverPanel
      key={member.dreadcastId}
      diveId={id}
      member={member}
      isOwn={member === own}
      canAct={canAct(member)}
      canSwap={live.access.loadAll}
      isLost={isLost}
      large={large}
      hasPvBelow={large && isPhone}
      hasKeys={keys.hasKeyboard && keys.isOn && member === keyed}
    />
  );
  const actable = shown === 'equipe' ? divers.filter(canAct) : [];

  return (
    <LiveLayout
      live={live}
      ownId={own?.dreadcastId}
      onTeam={own ? () => onView('equipe') : undefined}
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
      note={
        <>
          {keys.hasKeyboard && divers.some(canAct) ? (
            <KeysNote
              members={actable}
              keyed={keyed}
              name={keyed && keyed !== own ? shownName(keyed) : undefined}
              isIdle={!keyed}
              isOn={keys.isOn}
              onChoose={keys.choose}
            />
          ) : null}
          <GlossaryNote />
        </>
      }
      aside={
        <>
          {shown === 'moi' && others.length > 0 ? (
            <TeamSummary members={others} />
          ) : null}
          {live.objective || live.briefing ? (
            <details className={styles.fold}>
              <summary>Briefing</summary>
              {live.objective ? <p>{live.objective}</p> : null}
              {live.briefing ? <p>{live.briefing}</p> : null}
            </details>
          ) : null}
          <Journal
            events={live.events.map((event) => ({
              ...withPersonas(event, live.members, user?.dreadcastId),
              isOwn: isOwnEvent(event),
            }))}
          />
          {isWatched(live) ? (
            <details className={styles.fold} data-kind="watchers">
              <summary>{watchersLine(live)}</summary>
              <WatchersDetails dive={live} />
            </details>
          ) : null}
        </>
      }
    />
  );
};

/** What the keys do, for whom, and how to be rid of them. */
const KeysNote = ({
  members,
  keyed,
  name,
  isIdle,
  isOn,
  onChoose,
}: {
  /** Those one may act for, when their panels are on the page. */
  members: ReadonlyArray<LiveMember>;
  /** The one the keys act on. */
  keyed?: LiveMember;
  /** Someone else's panel. */
  name?: string;
  /** No panel chosen yet. */
  isIdle: boolean;
  isOn: boolean;
  onChoose: (isOn: boolean) => void;
}) => {
  const canMove = members.length > 1 || (isIdle && members.length > 0);
  useLiveKeys(isOn && canMove, (key) => {
    if (!('panel' in key)) {
      return false;
    }
    const index = keyed ? members.indexOf(keyed) : -1;
    // From one end to the other; without a panel yet, the arrow gives one.
    const next =
      index < 0
        ? members.at(key.panel > 0 ? 0 : -1)
        : members[(index + key.panel + members.length) % members.length];
    return next ? goToPanel(next.dreadcastId) : false;
  });
  return (
    <Note>
      {isOn
        ? `Au clavier${name ? `, pour ${name}` : ''}\u00A0: ${
            isIdle ? 'choisissez un panneau, puis ' : ''
          }1 à 9 allume ou coupe un programme, B retire un PV, S en rend un${
            canMove ? ', ← et → changent de plongeur' : ''
          }. `
        : 'Raccourcis clavier désactivés. '}
      <TextButton
        aria-label={`${isOn ? 'Désactiver' : 'Activer'} les raccourcis clavier`}
        onClick={() => onChoose(!isOn)}
      >
        {isOn ? 'Désactiver' : 'Activer'}
      </TextButton>
    </Note>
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
      <ErrorText className={styles.refused}>{error}</ErrorText>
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
