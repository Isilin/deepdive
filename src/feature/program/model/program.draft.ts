import { nextVersionLabel } from './program.format';

import { emptyToNull, HTTPS_URL_ERROR, isHttpsUrl } from '@/utils/text';
import {
  FIRST_VERSION_LABEL,
  PROGRAM_NAME_MAX,
  PROGRAM_TEXT_MAX,
  VERSION_LABEL_MAX,
  type ProgramScope,
  type ProgramType,
  type ProgramVisibility,
} from '@server/feature/program/program.rules';
import type {
  CreateProgramPayload,
  ProgramDetail,
  UpdateProgramPayload,
  VersionPayload,
} from '@server/feature/program/program.schema';

/** What the form does: another program, a correction, a new version. */
export type ProgramFormMode = 'create' | 'edit' | 'publish';

export interface ProgramDraft {
  name: string;
  type: ProgramType | '';
  imageUrl: string;
  sourceUrl: string;
  visibility: ProgramVisibility;
  label: string;
  changes: string;
  class: number;
  /** 0: the author shows no range. */
  classMin: number;
  classMax: number;
  variableCpu: boolean;
  scope: ProgramScope | '';
  description: string;
  effect: string;
  usage: string;
  validated: boolean;
}

export type ProgramErrors = Partial<Record<keyof ProgramDraft, string>>;

export const toProgramDraft = (
  mode: ProgramFormMode,
  program?: ProgramDetail,
): ProgramDraft => {
  const version = program?.versions[0];
  const isNewVersion = mode === 'publish';
  return {
    name: program?.name ?? '',
    type: program?.type ?? '',
    imageUrl: program?.imageUrl ?? '',
    sourceUrl: program?.sourceUrl ?? '',
    visibility: program?.visibility ?? 'perso',
    label: version
      ? isNewVersion
        ? nextVersionLabel(version.label)
        : version.label
      : FIRST_VERSION_LABEL,
    changes: isNewVersion ? '' : (version?.changes ?? ''),
    class: version?.class ?? 1,
    classMin: version?.classMin ?? 0,
    classMax: version?.classMax ?? 0,
    variableCpu: version?.variableCpu ?? false,
    scope: version?.scope ?? '',
    description: version?.description ?? '',
    effect: version?.effect ?? '',
    usage: version?.usage ?? '',
    // The compiler of the game has to accept each version.
    validated: isNewVersion ? false : (version?.validated ?? false),
  };
};

const checkText = (text: string, max: number, missing?: string) => {
  const length = text.trim().length;
  if (length === 0 && missing) {
    return missing;
  }
  return length > max ? `Raccourcissez : ${max} caractères au plus.` : null;
};

export const checkProgramDraft = (
  draft: ProgramDraft,
  mode: ProgramFormMode,
): ProgramErrors => {
  const errors: ProgramErrors = {};
  const report = (key: keyof ProgramDraft, error: string | null) => {
    if (error) {
      errors[key] = error;
    }
  };
  if (mode !== 'publish') {
    report(
      'name',
      checkText(draft.name, PROGRAM_NAME_MAX, 'Nommez le programme.'),
    );
    report('type', draft.type === '' ? 'Choisissez un type.' : null);
    for (const key of ['imageUrl', 'sourceUrl'] as const) {
      const url = emptyToNull(draft[key]);
      report(key, url && !isHttpsUrl(url) ? HTTPS_URL_ERROR : null);
    }
  }
  report(
    'label',
    checkText(
      draft.label,
      VERSION_LABEL_MAX,
      'Nommez la version, V1 par exemple.',
    ),
  );
  for (const key of ['changes', 'description', 'effect', 'usage'] as const) {
    report(key, checkText(draft[key], PROGRAM_TEXT_MAX));
  }
  const { classMin, classMax } = draft;
  report(
    'classMax',
    classMin === classMax && classMin === 0
      ? null
      : classMin === 0 || classMax === 0
        ? 'Donnez les deux bouts de la fourchette, ou aucun.'
        : classMin >= classMax
          ? 'La fin de la fourchette doit dépasser son début.'
          : null,
  );
  return errors;
};

const toVersion = (draft: ProgramDraft): VersionPayload => ({
  label: draft.label.trim(),
  changes: draft.changes.trim(),
  class: draft.class,
  classMin: draft.classMin || null,
  classMax: draft.classMax || null,
  variableCpu: draft.variableCpu,
  scope: draft.scope || null,
  description: draft.description.trim(),
  effect: draft.effect.trim(),
  usage: draft.usage.trim(),
  validated: draft.validated,
});

/** What to send, once checked. */
export type ProgramSubmission =
  | { mode: 'create'; payload: CreateProgramPayload }
  | { mode: 'edit'; id: string; payload: UpdateProgramPayload }
  | { mode: 'publish'; id: string; payload: { version: VersionPayload } };

export const toSubmission = (
  draft: ProgramDraft,
  mode: ProgramFormMode,
  program?: ProgramDetail,
): ProgramSubmission => {
  const version = toVersion(draft);
  const identity = {
    name: draft.name.trim(),
    type: draft.type as ProgramType,
    imageUrl: emptyToNull(draft.imageUrl),
    sourceUrl: emptyToNull(draft.sourceUrl),
  };
  if (mode === 'create' || !program) {
    return {
      mode: 'create',
      payload: { ...identity, visibility: draft.visibility, version },
    };
  }
  return mode === 'edit'
    ? {
        mode,
        id: program.id,
        payload: {
          ...identity,
          versionNumber: program.versionNumber,
          version,
        },
      }
    : { mode, id: program.id, payload: { version } };
};
