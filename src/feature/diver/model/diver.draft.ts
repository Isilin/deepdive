import type { Diver } from '../services/diver.api';

import { emptyToNull, HTTPS_URL_ERROR, isHttpsUrl } from '@/utils/text';
import {
  PERSONA_MAX,
  UBA_MAX,
  type DiveRole,
} from '@server/feature/diver/diver.rules';
import type { DiverPayload } from '@server/feature/diver/diver.schema';

/** The sheet as typed: figures stay text until they are sent. */
export interface DiverDraft {
  persona: string;
  avatarUrl: string;
  specialties: ReadonlyArray<DiveRole>;
  naturalUba: string;
  equipmentUba: string;
}

export type DiverErrors = Partial<Record<keyof DiverDraft, string>>;

export const toDiverDraft = (diver?: Diver): DiverDraft => ({
  persona: diver?.persona ?? '',
  avatarUrl: diver?.avatarUrl ?? '',
  specialties: diver?.specialties ?? [],
  naturalUba: String(diver?.naturalUba ?? ''),
  equipmentUba: String(diver?.equipmentUba ?? ''),
});

/** null when it is not a whole figure in range. An empty field is 0. */
export const parseUba = (text: string): number | null => {
  const trimmed = text.trim();
  if (!/^\d*$/.test(trimmed)) {
    return null;
  }
  const uba = Number(trimmed);
  return uba <= UBA_MAX ? uba : null;
};

const UBA_ERROR = `Entrez un nombre entier, de 0 à ${UBA_MAX}.`;

export const checkDiverDraft = (
  draft: DiverDraft,
): { payload: DiverPayload } | { errors: DiverErrors } => {
  const errors: DiverErrors = {};
  const persona = draft.persona.trim();
  if (persona === '') {
    errors.persona = 'Donnez le nom de votre persona dans la Matrice.';
  } else if (persona.length > PERSONA_MAX) {
    errors.persona = `Raccourcissez : ${PERSONA_MAX} caractères au plus.`;
  }
  const avatarUrl = emptyToNull(draft.avatarUrl);
  if (avatarUrl && !isHttpsUrl(avatarUrl)) {
    errors.avatarUrl = HTTPS_URL_ERROR;
  }
  const naturalUba = parseUba(draft.naturalUba);
  const equipmentUba = parseUba(draft.equipmentUba);
  if (naturalUba === null) {
    errors.naturalUba = UBA_ERROR;
  }
  if (equipmentUba === null) {
    errors.equipmentUba = UBA_ERROR;
  }
  if (
    naturalUba === null ||
    equipmentUba === null ||
    Object.keys(errors).length > 0
  ) {
    return { errors };
  }
  return {
    payload: {
      persona,
      avatarUrl,
      specialties: [...draft.specialties],
      naturalUba,
      equipmentUba,
    },
  };
};
