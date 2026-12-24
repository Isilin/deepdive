import type { LiveDive, LiveMember } from '@server/feature/live/live.schema';

/**
 * One precise order: what must become true, not a change. The diver and the
 * operator may give the same one.
 */
export type LiveAction = { dreadcastId: string } & (
  | { action: 'pv'; pv: number }
  | { action: 'activation'; programId: string; cpu: number | null }
  | { action: 'swap'; entering: string; leaving: string | null }
);

const change = (member: LiveMember, order: LiveAction): LiveMember => {
  switch (order.action) {
    case 'pv':
      return { ...member, pv: order.pv };
    case 'activation':
      return {
        ...member,
        programs: member.programs.map((program) =>
          program.id === order.programId && program.location === 'embarque'
            ? { ...program, activeCpu: order.cpu }
            : program,
        ),
      };
    case 'swap':
      return {
        ...member,
        programs: member.programs.map((program) => {
          if (program.id === order.entering) {
            return { ...program, location: 'embarque' };
          }
          return program.id === order.leaving
            ? { ...program, location: 'stocke', activeCpu: null }
            : program;
        }),
      };
  }
};

/**
 * The dive as it will be once these orders have arrived: their author sees
 * them at once. The journal waits for the server, which writes it.
 */
export const applyActions = <T extends Pick<LiveDive, 'members'>>(
  live: T,
  orders: ReadonlyArray<LiveAction>,
): T =>
  orders.reduce(
    (dive, order) => ({
      ...dive,
      members: dive.members.map((member) =>
        member.dreadcastId === order.dreadcastId
          ? change(member, order)
          : member,
      ),
    }),
    live,
  );
