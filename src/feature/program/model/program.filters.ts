import { parseSort, sortRows, type Sort } from '@/utils/sort';
import { matchesSearch } from '@/utils/text';
import {
  CLASS_MAX,
  PROGRAM_SCOPE_LABELS,
  PROGRAM_SCOPES,
  PROGRAM_TYPES,
  type ProgramScope,
  type ProgramType,
} from '@server/feature/program/program.rules';
import type { ProgramSummary } from '@server/feature/program/program.schema';

const PROGRAM_VIEWS = ['miens', 'autres'] as const;
type ProgramView = (typeof PROGRAM_VIEWS)[number];

const PROGRAM_COLUMNS = {
  nom: ({ name }: ProgramSummary) => name,
  type: ({ type }: ProgramSummary) => type,
  classe: ({ class: value }: ProgramSummary) => value,
  portee: ({ scope }: ProgramSummary) => scope && PROGRAM_SCOPE_LABELS[scope],
  auteurs: ({ authors }: ProgramSummary) =>
    authors.map(({ name }) => name).join(', ') || null,
};
export type ProgramColumn = keyof typeof PROGRAM_COLUMNS;
export type ProgramSort = Sort<ProgramColumn>;

export const DEFAULT_PROGRAM_SORT: ProgramSort = 'nom';

/** By name within the same type, class… */
export const sortPrograms = (
  programs: ReadonlyArray<ProgramSummary>,
  sort: ProgramSort = DEFAULT_PROGRAM_SORT,
) =>
  sortRows(sortRows(programs, 'nom', PROGRAM_COLUMNS), sort, PROGRAM_COLUMNS);

/** Filters of the catalogue, in the address: a link shares them. */
export interface ProgramFilters {
  /**
   * "miens": the player's own programs, and those given to them. "autres":
   * the personal programs of the others, for who may read them.
   */
  vue?: ProgramView;
  q?: string;
  type?: ProgramType;
  classe?: number;
  portee?: ProgramScope;
  auteur?: string;
  tri?: ProgramSort;
}

/** Whatever the address holds, only filters that exist come out. */
export const parseProgramFilters = (
  search: Record<string, unknown>,
): ProgramFilters => {
  const vue = PROGRAM_VIEWS.find((value) => value === search.vue);
  const type = PROGRAM_TYPES.find((value) => value === search.type);
  const portee = PROGRAM_SCOPES.find((value) => value === search.portee);
  const tri = parseSort(
    search.tri,
    Object.keys(PROGRAM_COLUMNS) as ProgramColumn[],
  );
  const classe = Number(search.classe);
  const text = (value: unknown) =>
    typeof value === 'string' || typeof value === 'number' ? String(value) : '';
  return {
    ...(vue && { vue }),
    ...(text(search.q) && { q: text(search.q) }),
    ...(type && { type }),
    ...(Number.isInteger(classe) &&
      classe >= 1 &&
      classe <= CLASS_MAX && { classe }),
    ...(portee && { portee }),
    ...(text(search.auteur) && { auteur: text(search.auteur) }),
    ...(tri && { tri }),
  };
};

export const isFiltered = ({
  q,
  type,
  classe,
  portee,
  auteur,
}: ProgramFilters) => Boolean(q || type || classe || portee || auteur);

/** Those set beside the search. */
export const countFilters = ({
  type,
  classe,
  portee,
  auteur,
}: ProgramFilters) => [type, classe, portee, auteur].filter(Boolean).length;

export const programsInView = (
  programs: ReadonlyArray<ProgramSummary>,
  { vue }: ProgramFilters,
) =>
  programs.filter(({ relation, visibility }) => {
    if (vue === 'miens') {
      return relation !== null;
    }
    return vue === 'autres'
      ? relation === null && visibility === 'perso'
      : visibility === 'libre';
  });

export const filterPrograms = (
  programs: ReadonlyArray<ProgramSummary>,
  { q = '', type, classe, portee, auteur }: ProgramFilters,
) =>
  programs.filter(
    (program) =>
      (!type || program.type === type) &&
      (!classe || program.class === classe) &&
      (!portee || program.scope === portee) &&
      (!auteur || program.authors.some(({ name }) => name === auteur)) &&
      matchesSearch(q, [
        program.name,
        program.versionLabel,
        program.type,
        program.description,
        program.effect,
        ...program.authors.map(({ name }) => name),
      ]),
  );

/** Authors to filter on, each once. */
export const authorNames = (programs: ReadonlyArray<ProgramSummary>) =>
  [
    ...new Set(
      programs.flatMap(({ authors }) => authors.map(({ name }) => name)),
    ),
  ].sort((a, b) => a.localeCompare(b, 'fr'));
