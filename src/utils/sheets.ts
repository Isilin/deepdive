/**
 * Sheets open in a panel beside any page. Which one is in the address: a
 * link shares it, and going back closes it.
 */
export interface OpenSheet {
  /** Id of a program. */
  programme?: string;
  /** Dreadcast id of a diver; a number when it reads as one. */
  plongeur?: string | number;
  /** What the words of the app mean. */
  lexique?: true;
}

/** Without this, the address would hold quotes around the id. */
const toParam = (dreadcastId: string): string | number =>
  String(Number(dreadcastId)) === dreadcastId
    ? Number(dreadcastId)
    : dreadcastId;

export const NO_SHEET: OpenSheet = {
  programme: undefined,
  plongeur: undefined,
  lexique: undefined,
};
export const programSheet = (id: string): OpenSheet => ({
  ...NO_SHEET,
  programme: id,
});
export const diverSheet = (dreadcastId: string): OpenSheet => ({
  ...NO_SHEET,
  plongeur: toParam(dreadcastId),
});
export const glossarySheet: OpenSheet = { ...NO_SHEET, lexique: true };

declare module '@tanstack/react-router' {
  interface HistoryState {
    /** Sheets opened one after the other since the page was alone. */
    sheets?: number;
  }
}

/**
 * How many steps back the page is alone again; none when the address was
 * reached another way, with its sheet already open.
 */
export const sheetsAfter = (
  opened: number | undefined,
  isAnyOpen: boolean,
): number | undefined => (isAnyOpen ? opened && opened + 1 : 1);

/** One sheet at a time, whatever the address holds. */
export const parseSheet = ({
  programme,
  plongeur,
  lexique,
}: Partial<Record<keyof OpenSheet, unknown>>): OpenSheet => {
  if (typeof programme === 'string' && programme !== '') {
    return { programme };
  }
  const id = typeof plongeur === 'number' ? String(plongeur) : plongeur;
  if (typeof id === 'string' && /^\d+$/.test(id)) {
    return { plongeur: toParam(id) };
  }
  return lexique === true ? { lexique } : {};
};

export const hasSheet = (search: OpenSheet): boolean =>
  Object.keys(parseSheet(search)).length > 0;
