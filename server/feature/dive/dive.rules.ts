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

/** Classes taken in the implant: the stored programs do not count. */
export const storageUsed = (
  programs: ReadonlyArray<{ location: ProgramLocation; class: number }>,
): number =>
  programs
    .filter(({ location }) => location === 'embarque')
    .reduce((total, program) => total + program.class, 0);
