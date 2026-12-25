import { diverName } from './dive.format';

import {
  isOperator,
  managesDive,
  storageUsed,
} from '@server/feature/dive/dive.rules';
import type { DiveMember, DiveProgram } from '@server/feature/dive/dive.schema';
import { diverCpu, diverStorage } from '@server/feature/diver/diver.rules';

export { isOperator, managesDive };

const plural = (count: number, word: string) =>
  `${count} ${word}${count > 1 ? 's' : ''}`;

/** What a member can carry; null when they have no sheet. */
export const capacityOf = ({ diver, programs }: DiveMember) => ({
  used: storageUsed(programs),
  storage: diver && diverStorage(diver),
  cpu: diver && diverCpu(diver),
});

/** What the team should look at before diving. Never blocking. */
export const teamAlerts = (members: ReadonlyArray<DiveMember>): string[] => {
  const alerts: string[] = [];
  if (!members.some(({ roles }) => isOperator(roles))) {
    alerts.push(
      'Aucun opérateur : personne ne pourra échanger de programme en plongée.',
    );
  }
  if (!members.some(({ roles }) => roles.includes('chef'))) {
    alerts.push('Aucun chef de plongée.');
  }
  for (const member of members) {
    const { used, storage } = capacityOf(member);
    if (isOperator(member.roles)) {
      continue;
    }
    if (storage === null) {
      alerts.push(`${diverName(member)} n’a pas de fiche : stockage inconnu.`);
    } else if (used > storage) {
      alerts.push(
        `${diverName(member)} dépasse son stockage de ${plural(used - storage, 'classe')}.`,
      );
    }
  }
  return alerts;
};

/** What to know about a loaded program, in a few words. */
export const programAlerts = (
  program: DiveProgram,
  cpu: number | null,
): string[] => [
  ...(program.usable ? [] : ['Repris par son auteur']),
  ...(program.validated ? [] : ['Non validé']),
  // With a variable CPU, one class is enough to start it.
  ...(cpu !== null && (program.variableCpu ? 1 : program.class) > cpu
    ? ['CPU insuffisant']
    : []),
];
