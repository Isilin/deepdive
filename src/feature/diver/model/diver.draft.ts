import type { Diver } from '../services/diver.api';

import { emptyToNull, HTTPS_URL_ERROR, isHttpsUrl } from '@/utils/text';
import { PERSONA_MAX, UBA_MAX } from '@server/feature/diver/diver.rules';
import type { DiverPayload } from '@server/feature/diver/diver.schema';

/** The sheet as typed: figures stay text until they are sent. */
export interface DiverDraft {
  persona: string;
  avatarUrl: string;
  naturalUba: string;
}

export type DiverErrors = Partial<Record<keyof DiverDraft, string>>;

export const toDiverDraft = (diver?: Diver): DiverDraft => ({
  persona: diver?.persona ?? '',
  avatarUrl: diver?.avatarUrl ?? '',
  naturalUba: String(diver?.naturalUba ?? ''),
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

export const UBA_ERROR = `Entrez un nombre entier, de 0 à ${UBA_MAX}.`;

/** `withPersona`: the caller knows it, and may change it. */
export const checkDiverDraft = (
  draft: DiverDraft,
  withPersona: boolean,
): { payload: DiverPayload } | { errors: DiverErrors } => {
  const errors: DiverErrors = {};
  const persona = draft.persona.trim();
  if (persona.length > PERSONA_MAX) {
    errors.persona = `Raccourcissez : ${PERSONA_MAX} caractères au plus.`;
  }
  const avatarUrl = emptyToNull(draft.avatarUrl);
  if (avatarUrl && !isHttpsUrl(avatarUrl)) {
    errors.avatarUrl = HTTPS_URL_ERROR;
  }
  const naturalUba = parseUba(draft.naturalUba);
  if (naturalUba === null) {
    errors.naturalUba = UBA_ERROR;
  }
  if (naturalUba === null || Object.keys(errors).length > 0) {
    return { errors };
  }
  return {
    payload: {
      naturalUba,
      ...(withPersona && {
        identity: { persona: persona === '' ? null : persona, avatarUrl },
      }),
    },
  };
};
