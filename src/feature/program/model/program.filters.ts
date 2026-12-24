import { matchesSearch } from '@/utils/text';
import {
  CLASS_MAX,
  PROGRAM_SCOPES,
  PROGRAM_TYPES,
  type ProgramScope,
  type ProgramType,
} from '@server/feature/program/program.rules';
import type { ProgramSummary } from '@server/feature/program/program.schema';

/** Filters of the catalogue, in the address: a link shares them. */
export interface ProgramFilters {
  /** "miens": the player's own programs, and those given to them. */
  vue?: 'miens';
  q?: string;
  type?: ProgramType;
  classe?: number;
  portee?: ProgramScope;
  auteur?: string;
}

/** Whatever the address holds, only filters that exist come out. */
export const parseProgramFilters = (
  search: Record<string, unknown>,
): ProgramFilters => {
  const type = PROGRAM_TYPES.find((value) => value === search.type);
  const portee = PROGRAM_SCOPES.find((value) => value === search.portee);
  const classe = Number(search.classe);
  const text = (value: unknown) =>
    typeof value === 'string' || typeof value === 'number' ? String(value) : '';
  return {
    ...(search.vue === 'miens' && { vue: 'miens' as const }),
    ...(text(search.q) && { q: text(search.q) }),
    ...(type && { type }),
    ...(Number.isInteger(classe) &&
      classe >= 1 &&
      classe <= CLASS_MAX && { classe }),
    ...(portee && { portee }),
    ...(text(search.auteur) && { auteur: text(search.auteur) }),
  };
};

export const isFiltered = ({
  q,
  type,
  classe,
  portee,
  auteur,
}: ProgramFilters) => Boolean(q || type || classe || portee || auteur);

export const programsInView = (
  programs: ReadonlyArray<ProgramSummary>,
  { vue }: ProgramFilters,
) =>
  programs.filter((program) =>
    vue === 'miens'
      ? program.relation !== null
      : program.visibility === 'libre',
  );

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
