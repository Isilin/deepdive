import { isOperator } from '@server/feature/dive/dive.rules';
import type { LiveDive, LiveMember } from '@server/feature/live/live.schema';

/** The whole team, or one's own panel first. */
export const LIVE_VIEWS = ['equipe', 'moi'] as const;
export type LiveView = (typeof LIVE_VIEWS)[number];

export const parseLiveView = (value: unknown): LiveView | undefined =>
  LIVE_VIEWS.find((view) => view === value);

/** Those in the Matrix, in the order they joined: a panel never moves. */
export const diversOf = ({ members }: Pick<LiveDive, 'members'>) =>
  members.filter(({ roles }) => !isOperator(roles));

/** Who leads sees the team first; a diver sees their own panel. */
export const defaultView = (own: LiveMember | undefined): LiveView =>
  own && !own.roles.includes('chef') ? 'moi' : 'equipe';

/** "En cours depuis 21:20, 4 plongeurs, v4r à l’opération". */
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
