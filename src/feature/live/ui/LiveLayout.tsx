import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
  type RefObject,
} from 'react';

import { shownName } from '../model/live.format';
import {
  barMembers,
  cpuOver,
  diversOf,
  isInAlert,
  liveTitle,
  teamLine,
} from '../model/live.view';
import type { FollowedDive } from '../services/live.api';
import { panelId } from './DiverPanel';
import styles from './LiveScreen.module.css';
import { NewAlerts } from './NewAlerts';
import { PvBadge } from './Pv';
import { TeamAlerts } from './TeamAlerts';
import { Timer } from './Timer';

import { formatHour } from '@/feature/dive';
import { DiveDescent, PageBody, PageHeader, StatePanel } from '@/ui';
import { useLiveLight } from '@/utils/depth';
import { COMPACT, useMediaQuery } from '@/utils/media';
import { useWakeLock } from '@/utils/wake-lock';
import type { LiveMember } from '@server/feature/live/live.schema';

interface LiveLayoutProps {
  live: Pick<FollowedDive, 'name' | 'startedAt' | 'clockOffset' | 'members'>;
  /** Around the clock; on a phone, at the bottom under the thumb. */
  dock?: ReactNode;
  /** After them, and never under the thumb: what ends the dive. */
  after?: ReactNode;
  /** When the state shown was received, once the connection is lost. */
  lostSince: number | null;
  /** What becomes of the page then. */
  lostNote: string;
  /** One panel instead of the whole team. */
  only?: ReactNode;
  panel: (member: LiveMember) => ReactNode;
  /** Under the panels. */
  note?: ReactNode;
  aside: ReactNode;
  /** No menu of the app above it on a phone. */
  isPublic?: boolean;
}

/** The dive under way: clock and state of the team stay in sight. */
export const LiveLayout = ({
  live,
  dock,
  after,
  lostSince,
  lostNote,
  only,
  panel,
  note,
  aside,
  isPublic = false,
}: LiveLayoutProps) => {
  const divers = diversOf(live);
  useWakeLock();
  useLiveLight();
  const top = useRef<HTMLDivElement>(null);
  const covered = useCovered(top);
  const [commands, setCommands] = useState<HTMLElement | null>(null);
  const docked = useHeight(commands);
  const isCompact = useMediaQuery(COMPACT);
  return (
    <>
      <DiveDescent />
      <NewAlerts members={divers} />
      <div className={styles.top} ref={top}>
        <PageHeader
          title={live.name}
          tabTitle={liveTitle(live.name, divers)}
          subtitle={
            // The clock is enough where the room is short.
            isCompact
              ? teamLine(live)
              : `En cours depuis ${formatHour(live.startedAt)}, ${teamLine(live)}`
          }
          actions={
            <div className={styles.actions}>
              {dock ? (
                <span className={styles.dock} ref={setCommands}>
                  {dock}
                </span>
              ) : null}
              <span className={styles.wide}>
                <TeamAlerts
                  members={divers}
                  onOpen={only ? undefined : goToPanel}
                />
                <Timer live={live} />
              </span>
              {after ? <span className={styles.after}>{after}</span> : null}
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
        <div
          className={styles.screen}
          style={
            {
              '--covered': `${covered}px`,
              '--dock': `${docked}px`,
            } as CSSProperties
          }
        >
          <div className={styles.main}>
            {only ? (
              only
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
            {note}
          </div>
          <div className={styles.aside}>{aside}</div>
        </div>
      </PageBody>
    </>
  );
};

/**
 * Height of what stays above the page: the header, or on a phone its bar
 * alone. It grows with the team, and when the connection is lost.
 */
const useCovered = (top: RefObject<HTMLDivElement | null>): number => {
  const [covered, setCovered] = useState(0);
  useEffect(() => {
    const header = top.current;
    const bar = header?.lastElementChild;
    if (!header || !(bar instanceof HTMLElement)) {
      return;
    }
    // On a phone, the header is no box of its own: it measures 0.
    const observer = new ResizeObserver(() =>
      setCovered(header.offsetHeight || bar.offsetHeight),
    );
    observer.observe(header);
    observer.observe(bar);
    return () => observer.disconnect();
  }, [top]);
  return covered;
};

/** Of the commands at the bottom of a phone; 0 where they are in the header. */
const useHeight = (element: HTMLElement | null): number => {
  const [height, setHeight] = useState(0);
  useEffect(() => {
    if (!element) {
      return;
    }
    const observer = new ResizeObserver(() => setHeight(element.offsetHeight));
    observer.observe(element);
    return () => {
      observer.disconnect();
      setHeight(0);
    };
  }, [element]);
  return height;
};

/** To the panel of a diver, just under the bar that stays above it. */
const goToPanel = (dreadcastId: string) => {
  const panel = document.getElementById(panelId(dreadcastId));
  panel?.scrollIntoView();
  panel?.focus({ preventScroll: true });
};

/** The team at the top of a phone, whatever is being read below. */
const TeamBar = ({
  members,
  isLinked,
}: {
  members: ReadonlyArray<LiveMember>;
  /** Their panels are on the page: a press leads there. */
  isLinked: boolean;
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const { shown, others } = barMembers(members);
  const waiting = others.filter(isInAlert).length;
  return (
    <ul className={styles.teamBar} aria-label="État de l’équipe">
      {(isOpen ? members : shown).map((member) => {
        const { dreadcastId, pv } = member;
        const over = cpuOver(member);
        const state = (
          <>
            <span className={styles.who}>
              <span title={shownName(member)}>{shownName(member)}</span>
              {over > 0 ? <b>CPU +{over}</b> : null}
            </span>
            <PvBadge pv={pv} compact />
          </>
        );
        return (
          <li key={dreadcastId}>
            {isLinked ? (
              <button type="button" onClick={() => goToPanel(dreadcastId)}>
                {state}
              </button>
            ) : (
              state
            )}
          </li>
        );
      })}
      {others.length > 0 ? (
        <li>
          <button
            type="button"
            className={styles.others}
            aria-expanded={isOpen}
            onClick={() => setIsOpen(!isOpen)}
          >
            <span className={styles.who}>
              <span>{isOpen ? 'Réduire' : `${others.length} autres`}</span>
              {waiting > 0 && !isOpen ? <b>{waiting} en alerte</b> : null}
            </span>
          </button>
        </li>
      ) : null}
    </ul>
  );
};
