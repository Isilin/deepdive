import type { Crew } from '../services/crew.api';

import type { CrewPayload } from '@server/feature/crew/crew.schema';
import { DIVE_NAME_MAX, isLeader } from '@server/feature/dive/dive.rules';
import type { DiveRole } from '@server/feature/diver/diver.rules';

export interface CrewDraft {
  name: string;
  members: Crew['members'];
}

export interface CrewErrors {
  name?: string;
  members?: string;
}

export const toCrewDraft = (crew?: Crew): CrewDraft => ({
  name: crew?.name ?? '',
  members: crew?.members ?? [],
});

/** Whoever takes the lead relieves the one who had it. */
export const givePlaces = (
  members: CrewDraft['members'],
  member: CrewDraft['members'][number],
  roles: DiveRole[],
): CrewDraft['members'] =>
  members.map((other) => {
    if (other === member) {
      return { ...member, roles };
    }
    return isLeader(roles)
      ? { ...other, roles: other.roles.filter((role) => role !== 'chef') }
      : other;
  });

/** Shared with the short form of a dive, which only asks for the name. */
export const checkCrewName = (name: string): string | undefined => {
  if (name.trim() === '') {
    return 'Nommez l’équipe type.';
  }
  return name.trim().length > DIVE_NAME_MAX
    ? `Raccourcissez : ${DIVE_NAME_MAX} caractères au plus.`
    : undefined;
};

export const checkCrewDraft = ({ name, members }: CrewDraft): CrewErrors => {
  const nameError = checkCrewName(name);
  return {
    ...(nameError && { name: nameError }),
    ...(members.length === 0 && { members: 'Ajoutez au moins un plongeur.' }),
  };
};

export const toCrewPayload = ({
  name,
  members,
}: {
  name: string;
  members: ReadonlyArray<CrewPayload['members'][number]>;
}): CrewPayload => ({
  name: name.trim(),
  members: members.map(({ dreadcastId, roles }) => ({ dreadcastId, roles })),
});
