/**
 * Sheets open in a panel beside any page. Which one is in the address: a
 * link shares it, and going back closes it.
 */
export interface OpenSheet {
  /** Id of a program. */
  programme?: string;
  /** Dreadcast id of a diver; a number when it reads as one. */
  plongeur?: string | number;
}

/** Without this, the address would hold quotes around the id. */
const toParam = (dreadcastId: string): string | number =>
  String(Number(dreadcastId)) === dreadcastId
    ? Number(dreadcastId)
    : dreadcastId;

export const programSheet = (id: string): OpenSheet => ({
  programme: id,
  plongeur: undefined,
});
export const diverSheet = (dreadcastId: string): OpenSheet => ({
  programme: undefined,
  plongeur: toParam(dreadcastId),
});
export const NO_SHEET: OpenSheet = {
  programme: undefined,
  plongeur: undefined,
};

/** One sheet at a time, whatever the address holds. */
export const parseSheet = ({
  programme,
  plongeur,
}: Partial<Record<keyof OpenSheet, unknown>>): OpenSheet => {
  if (typeof programme === 'string' && programme !== '') {
    return { programme };
  }
  const id = typeof plongeur === 'number' ? String(plongeur) : plongeur;
  return typeof id === 'string' && /^\d+$/.test(id)
    ? { plongeur: toParam(id) }
    : {};
};
