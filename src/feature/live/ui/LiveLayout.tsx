import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type ReactNode,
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
import { goToPanel } from './DiverPanel';
import styles from './LiveScreen.module.css';
import { NewAlerts } from './NewAlerts';
import { PvBadge } from './Pv';
import { TeamAlerts } from './TeamAlerts';
import { Timer } from './Timer';

import { formatHour } from '@/feature/dive';
import { DiveDescent, PageBody, PageHeader, StatePanel } from '@/ui';
import { useLiveLight } from '@/utils/depth';
import { COMPACT, twoLinesUpTo, useMediaQuery } from '@/utils/media';
import { useWakeLock } from '@/utils/wake-lock';
import type { LiveMember } from '@server/feature/live/live.schema';

interface LiveLayoutProps {
  live: Pick<FollowedDive, 'name' | 'startedAt' | 'clockOffset' | 'members'>;
  /** The diver who reads. */
  ownId?: string;
  /** Leaves the single panel for those of the team. */
  onTeam?: () => void;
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
  ownId,
  onTeam,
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
  const covered = useCovered(top, lostSince !== null);
  const goTo = useGoToPanel(onTeam);
  const [commands, setCommands] = useState<HTMLElement | null>(null);
  const docked = useHeight(commands);
  const isCompact = useMediaQuery(COMPACT);
  const isTwoLines = useMediaQuery(
    // The view to choose; the menu of the app, absent from a shared dive.
    twoLinesUpTo(onTeam ? 1500 : isPublic ? 1100 : 1240),
  );
  return (
    <>
      <DiveDescent />
      <NewAlerts members={divers} ownId={ownId} />
      <div
        className={styles.top}
        data-lines={isTwoLines ? '2' : undefined}
        ref={top}
      >
        <PageHeader
          title={live.name}
          tabTitle={liveTitle(live.name, divers, ownId)}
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
                <TeamAlerts members={divers} ownId={ownId} onOpen={goTo} />
                <Timer live={live} />
              </span>
              {after ? <span className={styles.after}>{after}</span> : null}
            </div>
          }
        />
        <div className={styles.bar} data-public={isPublic}>
          <div className={styles.narrow}>
            <Timer live={live} />
            <TeamBar members={divers} onOpen={goTo} />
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
 * alone. It grows with the team. A sheet opened beside the dive starts under
 * it, and under what is said of a lost connection.
 */
const useCovered = (
  top: { readonly current: HTMLDivElement | null },
  isLost: boolean,
): number => {
  const [covered, setCovered] = useState(0);
  useEffect(() => {
    const header = top.current;
    const bar = header?.lastElementChild;
    if (!header || !(bar instanceof HTMLElement)) {
      return;
    }
    const root = document.documentElement;
    // On a phone, the bar comes up with the page before it stays.
    const place = () => {
      const lost = bar.querySelector('output')?.lastElementChild;
      const { bottom } = (lost ?? bar).getBoundingClientRect();
      root.style.setProperty('--sheet-top', `${Math.max(0, bottom)}px`);
    };
    // On a phone, the header is no box of its own: it measures 0.
    const observer = new ResizeObserver(() => {
      setCovered(header.offsetHeight || bar.offsetHeight);
      place();
    });
    observer.observe(header);
    observer.observe(bar);
    place();
    window.addEventListener('scroll', place, { passive: true });
    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', place);
      root.style.removeProperty('--sheet-top');
    };
  }, [top, isLost]);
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

/**
 * To the panel of a diver. When the page shows a single other one, the whole
 * team comes first.
 */
const useGoToPanel = (onTeam?: () => void) => {
  const awaited = useRef<string | null>(null);
  // After each render: the team may have just come.
  useEffect(() => {
    if (awaited.current && goToPanel(awaited.current)) {
      awaited.current = null;
    }
  });
  return (dreadcastId: string) => {
    if (!goToPanel(dreadcastId)) {
      awaited.current = dreadcastId;
      onTeam?.();
    }
  };
};

/** The team at the top of a phone, whatever is being read below. */
const TeamBar = ({
  members,
  onOpen,
}: {
  members: ReadonlyArray<LiveMember>;
  onOpen: (dreadcastId: string) => void;
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const { shown, others } = barMembers(members);
  const waiting = others.filter(isInAlert).length;
  return (
    <ul className={styles.teamBar} aria-label="État de l’équipe">
      {(isOpen ? members : shown).map((member) => {
        const { dreadcastId, pv } = member;
        const over = cpuOver(member);
        return (
          <li key={dreadcastId}>
            <button type="button" onClick={() => onOpen(dreadcastId)}>
              <span className={styles.who}>
                <span title={shownName(member)}>{shownName(member)}</span>
                {over > 0 ? <b>CPU +{over}</b> : null}
              </span>
              <PvBadge pv={pv} compact />
            </button>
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
