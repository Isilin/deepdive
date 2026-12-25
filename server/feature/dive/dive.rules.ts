import type { DiveRole } from '../diver/diver.rules.js';

export const DIVE_NAME_MAX = 80;
export const OBJECTIVE_MAX = 200;
export const BRIEFING_MAX = 4000;
/** Places one member can hold in the same dive. */
export const MEMBER_ROLES_MAX = 2;

/**
 * `embarque`: in the implant, counted in the storage. `stocke`: beside it,
 * the operator can swap it in during the dive.
 */
export const PROGRAM_LOCATIONS = ['embarque', 'stocke'] as const;
export type ProgramLocation = (typeof PROGRAM_LOCATIONS)[number];

/** The operator stays out of the Matrix: no programs of their own. */
export const isOperator = (roles: ReadonlyArray<DiveRole>): boolean =>
  roles.includes('operateur');

/** Besides the creator, who runs the dive. */
export const managesDive = (roles: ReadonlyArray<DiveRole>): boolean =>
  roles.includes('chef') || isOperator(roles);

/**
 * Places proposed to a player who joins, from their usual specialties. A
 * dive has one leader and one operator: a place already held is not
 * proposed again. An operator does nothing else.
 */
export const defaultRoles = (
  specialties: ReadonlyArray<DiveRole>,
  taken: ReadonlyArray<DiveRole>,
): DiveRole[] => {
  const free = specialties.filter(
    (role) =>
      !((role === 'chef' || role === 'operateur') && taken.includes(role)),
  );
  return free[0] === 'operateur'
    ? ['operateur']
    : free.filter((role) => role !== 'operateur').slice(0, MEMBER_ROLES_MAX);
};

export const REPORT_MAX = 8000;

/** How far back the start of a dive can be corrected. */
export const START_HOURS_MAX = 24;

/** Wounds a diver can take. */
export const PV_MAX = 3;
/** Highest CPU a program can take. */
export const ACTIVE_CPU_MAX = 10;

/**
 * In the alphabetical order of a French reader: the database would put "Écran"
 * after "Zone". Same names keep the order they come in.
 */
export const byName = <T extends { name: string }>(
  programs: ReadonlyArray<T>,
): T[] =>
  [...programs].sort((a, b) =>
    a.name.localeCompare(b.name, 'fr', { sensitivity: 'base' }),
  );

/** Classes taken in the implant: the stored programs do not count. */
export const storageUsed = (
  programs: ReadonlyArray<{ location: ProgramLocation; class: number }>,
): number =>
  programs
    .filter(({ location }) => location === 'embarque')
    .reduce((total, program) => total + program.class, 0);

interface Runnable {
  class: number;
  classMin: number | null;
  classMax: number | null;
  variableCpu: boolean;
}

/**
 * CPU a program may take once active: its class, or for a variable CPU each
 * step of the range its author shows (up to the highest CPU of a diver
 * without one).
 */
export const cpuChoices = (program: Runnable): number[] => {
  if (!program.variableCpu) {
    return [program.class];
  }
  const from = program.classMin ?? 1;
  const to = program.classMax ?? Math.max(4, program.class);
  return Array.from({ length: to - from + 1 }, (_, index) => from + index);
};

export const cpuUsed = (
  programs: ReadonlyArray<{ activeCpu: number | null }>,
): number =>
  programs.reduce((total, { activeCpu }) => total + (activeCpu ?? 0), 0);

/** Where a dive stands: each step has its own screen and its own rules. */
export type DivePhase = 'preparation' | 'live' | 'ended';

export const phaseOf = (dive: {
  startedAt: string | null;
  endedAt: string | null;
}): DivePhase => {
  if (dive.endedAt !== null) {
    return 'ended';
  }
  return dive.startedAt === null ? 'preparation' : 'live';
};
