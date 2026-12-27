import { parseUba, UBA_ERROR } from '@/feature/diver';
import type { ProgramSummary } from '@/feature/program';
import type { ProgramLocation } from '@server/feature/dive/dive.rules';
import type { DiveProgram } from '@server/feature/dive/dive.schema';
import {
  PROFILE_NAME_MAX,
  type ProfileRole,
} from '@server/feature/diver/diver.rules';
import type {
  DiverProfile,
  ProfilePayload,
} from '@server/feature/diver/profile.schema';

/** The profile as typed: figures stay text until they are sent. */
export interface ProfileDraft {
  name: string;
  role: ProfileRole | null;
  equipmentUba: string;
  isFavorite: boolean;
  programs: ReadonlyArray<DiveProgram>;
}

export type ProfileErrors = Partial<Record<'name' | 'equipmentUba', string>>;

export const toProfileDraft = (profile?: DiverProfile): ProfileDraft => ({
  name: profile?.name ?? '',
  role: profile?.role ?? null,
  equipmentUba: String(profile?.equipmentUba ?? ''),
  isFavorite: profile?.isFavorite ?? false,
  programs: profile?.programs ?? [],
});

const toLoaded = (
  program: ProgramSummary,
  location: ProgramLocation,
): DiveProgram => ({
  id: program.id,
  location,
  name: program.name,
  type: program.type,
  versionLabel: program.versionLabel,
  class: program.class,
  classMin: program.classMin,
  classMax: program.classMax,
  variableCpu: program.variableCpu,
  scope: program.scope,
  validated: program.validated,
  usable: true,
  readable: true,
});

/** Adds a program; one already there stays where it is. */
export const withProgram = (
  programs: ReadonlyArray<DiveProgram>,
  program: ProgramSummary,
  location: ProgramLocation,
): DiveProgram[] =>
  programs.some(({ id }) => id === program.id)
    ? [...programs]
    : [...programs, toLoaded(program, location)];

export const checkProfileDraft = (
  draft: ProfileDraft,
): { payload: ProfilePayload } | { errors: ProfileErrors } => {
  const errors: ProfileErrors = {};
  const name = draft.name.trim();
  if (name === '') {
    errors.name = 'Donnez un nom à ce profil.';
  } else if (name.length > PROFILE_NAME_MAX) {
    errors.name = `Raccourcissez : ${PROFILE_NAME_MAX} caractères au plus.`;
  }
  const equipmentUba = parseUba(draft.equipmentUba);
  if (equipmentUba === null) {
    errors.equipmentUba = UBA_ERROR;
  }
  if (equipmentUba === null || errors.name !== undefined) {
    return { errors };
  }
  return {
    payload: {
      name,
      role: draft.role,
      equipmentUba,
      isFavorite: draft.isFavorite,
      programs: draft.programs.map(({ id, location }) => ({ id, location })),
    },
  };
};

/** To send a saved profile again with one thing changed. */
export const toProfilePayload = (profile: DiverProfile): ProfilePayload => ({
  name: profile.name,
  role: profile.role,
  equipmentUba: profile.equipmentUba,
  isFavorite: profile.isFavorite,
  programs: profile.programs.map(({ id, location }) => ({ id, location })),
});
