import {
  isLeader,
  isOperator,
  managesDive,
  storageUsed,
} from '@server/feature/dive/dive.rules';
import type {
  DiveDetail,
  DiveMember,
  DiveProgram,
} from '@server/feature/dive/dive.schema';
import {
  DIVE_ROLE_LABELS,
  diverCpu,
  diverStorage,
} from '@server/feature/diver/diver.rules';
import type { DiverProfile } from '@server/feature/diver/profile.schema';

export { isOperator, managesDive };

const plural = (count: number, word: string) =>
  `${count} ${word}${count > 1 ? 's' : ''}`;

/** What a member can carry; null when they have no sheet. */
export const capacityOf = ({ diver, programs }: DiveMember) => ({
  used: storageUsed(programs),
  storage: diver && diverStorage(diver),
  cpu: diver && diverCpu(diver),
});

/**
 * The loadout is no longer the one of the profile it came from: another
 * profile would undo what was chosen by hand.
 */
export const isHandMade = (
  programs: ReadonlyArray<DiveProgram>,
  profile: DiverProfile | undefined,
): boolean => {
  const keys = (list: ReadonlyArray<DiveProgram>) =>
    list
      .map(({ id, location }) => `${id} ${location}`)
      .sort()
      .join();
  return (
    keys(programs) !==
    keys((profile?.programs ?? []).filter(({ usable }) => usable))
  );
};

export const formatPlaces = (roles: DiveMember['roles']): string =>
  roles.map((role) => DIVE_ROLE_LABELS[role]).join(', ');

/** A diver with a step left before the dive: see ReadySteps. */
export const isUnready = (member: DiveMember): boolean =>
  !isOperator(member.roles) &&
  (member.diver === null || hasNothingLoaded(member));

/** One line for all those it is true of, however many. */
const forAll = (
  members: ReadonlyArray<DiveMember>,
  one: string,
  many: string,
): string[] =>
  members.length === 0
    ? []
    : [
        `${members.map(({ name }) => name).join(', ')} ${members.length === 1 ? one : many}`,
      ];

/** Nothing in the implant: they would dive with their bare hands. */
export const hasNothingLoaded = ({ programs }: Pick<DiveMember, 'programs'>) =>
  !programs.some(({ location }) => location === 'embarque');

/** Embarked, though they could never start. */
const stuckPrograms = (member: DiveMember) => {
  const { cpu } = capacityOf(member);
  return member.programs.filter(
    (program) => program.location === 'embarque' && isBeyondCpu(program, cpu),
  );
};

/** What a diver lacks, in short; nothing: they are ready. */
export const memberGaps = (member: DiveMember): string[] => {
  if (isOperator(member.roles)) {
    return [];
  }
  const { used, storage } = capacityOf(member);
  const stuck = stuckPrograms(member);
  return [
    member.roles.length === 0 ? 'sans poste' : null,
    member.diver === null ? 'pas de fiche' : null,
    hasNothingLoaded(member) ? 'aucun programme embarqué' : null,
    storage !== null && used > storage
      ? `dépasse de ${plural(used - storage, 'classe')}`
      : null,
    stuck.length > 0
      ? `CPU trop faible pour ${stuck.map(({ name }) => name).join(', ')}`
      : null,
  ].filter((gap) => gap !== null);
};

/** Places nobody holds yet: steps left, not mistakes. */
export const placesToFill = (members: ReadonlyArray<DiveMember>): string[] => [
  ...(members.some(({ roles }) => isOperator(roles))
    ? []
    : ['Désigner un opérateur : lui seul échange les programmes en plongée.']),
  ...(members.some(({ roles }) => isLeader(roles))
    ? []
    : ['Désigner un chef de plongée.']),
];

/** What the team should look at before diving. Never blocking. */
export const teamAlerts = (members: ReadonlyArray<DiveMember>): string[] => {
  const alerts: string[] = [];
  if (!members.some(({ roles }) => isOperator(roles))) {
    alerts.push(
      'Aucun opérateur : personne ne pourra échanger de programme en plongée.',
    );
  }
  if (!members.some(({ roles }) => isLeader(roles))) {
    alerts.push('Aucun chef de plongée.');
  }
  const divers = members.filter(({ roles }) => !isOperator(roles));
  const hasSheet = ({ diver }: DiveMember) => diver !== null;
  alerts.push(
    ...forAll(
      divers.filter(({ roles }) => roles.length === 0),
      'n’a pas de poste.',
      'n’ont pas de poste.',
    ),
    ...forAll(
      divers.filter((member) => !hasSheet(member)),
      'n’a pas de fiche : stockage inconnu.',
      'n’ont pas de fiche : stockage inconnu.',
    ),
    ...forAll(
      divers.filter(hasNothingLoaded),
      'n’embarque aucun programme.',
      'n’embarquent aucun programme.',
    ),
  );
  for (const member of divers) {
    const { used, storage } = capacityOf(member);
    if (storage !== null && used > storage) {
      alerts.push(
        `${member.name} dépasse son stockage de ${plural(used - storage, 'classe')}.`,
      );
    }
    const stuck = stuckPrograms(member);
    if (stuck.length > 0) {
      alerts.push(
        `${member.name} n’a pas assez de CPU pour ${stuck.map(({ name }) => name).join(', ')}.`,
      );
    }
  }
  return alerts;
};

/** Those asked to dive who have not answered. */
export const waitingGuests = ({ guests }: Pick<DiveDetail, 'guests'>) =>
  guests.filter(
    ({ isObserver, status }) => !isObserver && status === 'pending',
  );

/** The same, and what the launch itself undoes. */
export const launchAlerts = (
  dive: Pick<DiveDetail, 'guests' | 'lateJoin' | 'members'>,
): string[] => {
  const waiting = waitingGuests(dive).map(({ name }) => name);
  return [
    ...teamAlerts(dive.members),
    ...(waiting.length === 0 || dive.lateJoin
      ? []
      : [
          waiting.length === 1
            ? `${waiting[0]} n’a pas répondu : son invitation expirera.`
            : `${waiting.join(', ')} n’ont pas répondu : leurs invitations expireront.`,
        ]),
  ];
};

/** It could never start. With a variable CPU, one class is enough. */
const isBeyondCpu = (program: DiveProgram, cpu: number | null): boolean =>
  cpu !== null && (program.variableCpu ? 1 : program.class) > cpu;

/** What to know about a loaded program, in a few words. */
export const programAlerts = (
  program: DiveProgram,
  cpu: number | null,
): string[] => [
  ...(program.usable ? [] : ['Repris par son auteur']),
  ...(program.validated ? [] : ['Non validé']),
  ...(isBeyondCpu(program, cpu) ? ['CPU insuffisant'] : []),
];
