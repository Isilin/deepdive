import {
  BRIEFING_MAX,
  DIVE_NAME_MAX,
  OBJECTIVE_MAX,
} from '@server/feature/dive/dive.rules';
import type {
  CreateDivePayload,
  DiveDetail,
} from '@server/feature/dive/dive.schema';

/** A dive as typed; the date is the local one of the field. */
export interface DiveDraft {
  name: string;
  /** "2026-12-24T21:00", empty when it is still to be set. */
  date: string;
  objective: string;
  briefing: string;
}

export type DiveErrors = Partial<Record<keyof DiveDraft, string>>;

const pad = (value: number) => String(value).padStart(2, '0');

/** What a datetime-local field holds, in the player's time zone. */
export const toLocalInput = (timestamp: string | null): string => {
  if (timestamp === null) {
    return '';
  }
  const date = new Date(timestamp);
  const day = [
    date.getFullYear(),
    pad(date.getMonth() + 1),
    pad(date.getDate()),
  ].join('-');
  return `${day}T${pad(date.getHours())}:${pad(date.getMinutes())}`;
};

export const toDiveDraft = (dive?: DiveDetail): DiveDraft => ({
  name: dive?.name ?? '',
  date: toLocalInput(dive?.scheduledAt ?? null),
  objective: dive?.objective ?? '',
  briefing: dive?.briefing ?? '',
});

/** The next one, like a former dive: only its date is another. */
export const toSimilarDraft = (source: DiveDetail): DiveDraft => ({
  ...toDiveDraft(source),
  date: '',
});

/** A date behind us: a slip, or a dive noted late. */
export const isPastDate = (date: string, now: number): boolean =>
  // Not a date yet: never smaller.
  new Date(date).getTime() < now;

const tooLong = (max: number) => `Raccourcissez : ${max} caractères au plus.`;

export const checkDiveDraft = (
  draft: DiveDraft,
):
  | { payload: Omit<CreateDivePayload, 'crewId' | 'sourceId'> }
  | { errors: DiveErrors } => {
  const errors: DiveErrors = {};
  const name = draft.name.trim();
  const objective = draft.objective.trim();
  const briefing = draft.briefing.trim();
  if (name === '') {
    errors.name = 'Nommez la plongée.';
  } else if (name.length > DIVE_NAME_MAX) {
    errors.name = tooLong(DIVE_NAME_MAX);
  }
  if (objective.length > OBJECTIVE_MAX) {
    errors.objective = tooLong(OBJECTIVE_MAX);
  }
  if (briefing.length > BRIEFING_MAX) {
    errors.briefing = tooLong(BRIEFING_MAX);
  }
  const date = draft.date === '' ? null : new Date(draft.date);
  if (date && Number.isNaN(date.getTime())) {
    errors.date = 'Donnez le jour et l’heure, ou laissez les deux vides.';
  }
  return Object.keys(errors).length > 0
    ? { errors }
    : {
        payload: {
          name,
          objective,
          briefing,
          scheduledAt: date?.toISOString() ?? null,
        },
      };
};
