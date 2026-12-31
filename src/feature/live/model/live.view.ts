import { shownName } from './live.format';

import { cpuUsed, isLeader, isOperator } from '@server/feature/dive/dive.rules';
import type { LiveDive, LiveMember } from '@server/feature/live/live.schema';

/** The whole team, or one's own panel first. */
export const LIVE_VIEWS = ['equipe', 'moi'] as const;
export type LiveView = (typeof LIVE_VIEWS)[number];

export const parseLiveView = (value: unknown): LiveView | undefined =>
  LIVE_VIEWS.find((view) => view === value);

/** Those in the Matrix, in the order they joined: a panel never moves. */
export const diversOf = ({ members }: Pick<LiveDive, 'members'>) =>
  members.filter(({ roles }) => !isOperator(roles));

/** No PV left. */
export const isDown = ({ pv }: Pick<LiveMember, 'pv'>): boolean => pv === 0;

/** CPU taken beyond what they have; 0 when it holds, or is unknown. */
export const cpuOver = ({
  cpu,
  programs,
}: Pick<LiveMember, 'cpu' | 'programs'>): number =>
  cpu === null ? 0 : Math.max(0, cpuUsed(programs) - cpu);

export interface LiveAlert {
  tone: 'danger' | 'warning';
  label: string;
  members: ReadonlyArray<LiveMember>;
}

/** What cannot wait, the worst first. */
export const liveAlerts = (members: ReadonlyArray<LiveMember>): LiveAlert[] => {
  const down = members.filter(isDown);
  const over = members.filter((member) => cpuOver(member) > 0);
  const [first] = over;
  return [
    ...(down.length > 0
      ? [{ tone: 'danger' as const, label: '0 PV', members: down }]
      : []),
    ...(first
      ? [
          {
            tone: 'warning' as const,
            label: over.length === 1 ? `CPU +${cpuOver(first)}` : 'CPU dépassé',
            members: over,
          },
        ]
      : []),
  ];
};

/** A team of this size fits whole in the bar of a phone, on two lines. */
const BAR = 4;

/**
 * Who the bar of a phone names: everyone, or in a larger team those who need
 * the most attention, in the order of the team, beside a count of the others.
 */
export const barMembers = (
  members: ReadonlyArray<LiveMember>,
): { shown: ReadonlyArray<LiveMember>; others: ReadonlyArray<LiveMember> } => {
  if (members.length <= BAR) {
    return { shown: members, others: [] };
  }
  const worst = new Set(
    [...members]
      .sort(
        (a, b) =>
          Number(isDown(b)) - Number(isDown(a)) ||
          Number(cpuOver(b) > 0) - Number(cpuOver(a) > 0) ||
          a.pv - b.pv,
      )
      .slice(0, BAR - 1),
  );
  return {
    shown: members.filter((member) => worst.has(member)),
    others: members.filter((member) => !worst.has(member)),
  };
};

/** No PV left, or beyond their CPU. */
export const isInAlert = (member: LiveMember): boolean =>
  isDown(member) || cpuOver(member) > 0;

/** In an alert, one is not called by one's own name. */
export const alertName = (
  member: Pick<LiveMember, 'dreadcastId' | 'name' | 'persona'>,
  ownId: string | undefined,
): string => (member.dreadcastId === ownId ? 'vous' : shownName(member));

/** Named by an alert; beyond, they are counted. */
export const NAMED = 2;

/** "0 PV : Abysse · Assaut": read on the tab, behind the game. */
export const liveTitle = (
  name: string,
  members: ReadonlyArray<LiveMember>,
  ownId?: string,
): string =>
  [
    ...liveAlerts(members).map(({ label, members: concerned }) => {
      const more = concerned.length - NAMED;
      const names = concerned
        .slice(0, NAMED)
        .map((member) => alertName(member, ownId))
        .join(', ');
      return `${label}\u00A0: ${names}${more > 0 ? ` +${more}` : ''}`;
    }),
    name,
  ].join(' · ');

/** Each alert of each diver, to tell those that are new. */
export const alertsOf = (
  members: ReadonlyArray<LiveMember>,
  ownId?: string,
): ReadonlyMap<string, string> =>
  new Map(
    members.flatMap((member) => {
      const { dreadcastId } = member;
      const name = alertName(member, ownId);
      return [
        ...(isDown(member)
          ? [[`pv ${dreadcastId}`, `0 PV\u00A0: ${name}`] as const]
          : []),
        ...(cpuOver(member) > 0
          ? [[`cpu ${dreadcastId}`, `CPU dépassé\u00A0: ${name}`] as const]
          : []),
      ];
    }),
  );

/** Who leads sees the team first; a diver sees their own panel. */
export const defaultView = (own: LiveMember | undefined): LiveView =>
  own && !isLeader(own.roles) ? 'moi' : 'equipe';

/** "4 plongeurs, opérateur Vera". */
export const teamLine = (live: Pick<LiveDive, 'members'>): string => {
  const divers = diversOf(live).length;
  const operators = live.members.filter(({ roles }) => isOperator(roles));
  return [
    `${divers} plongeur${divers > 1 ? 's' : ''}`,
    operators.length > 0
      ? `opérateur ${operators.map(({ name }) => name).join(' et ')}`
      : 'sans opérateur',
  ].join(', ');
};
