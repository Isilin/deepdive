import { byName } from '@server/feature/dive/dive.rules';
import type {
  LiveDive,
  LiveMember,
  LiveProgram,
} from '@server/feature/live/live.schema';

/**
 * One precise order: what must become true, not a change. The diver and the
 * operator may give the same one.
 */
export type LiveAction = { dreadcastId: string } & (
  | { action: 'pv'; pv: number }
  | { action: 'activation'; programId: string; cpu: number | null }
  | { action: 'swap'; entering: string; leaving: string | null }
  /** A program that was forgotten, where it goes. */
  | { action: 'load'; program: LiveProgram }
  | { action: 'unload'; programId: string }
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
    case 'load':
      return member.programs.some(({ id }) => id === order.program.id)
        ? member
        : { ...member, programs: byName([...member.programs, order.program]) };
    case 'unload':
      return {
        ...member,
        programs: member.programs.filter(({ id }) => id !== order.programId),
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
