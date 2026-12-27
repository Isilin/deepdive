import { sortRows, type Sort } from '@/utils/sort';
import {
  DIVE_ROLES,
  diverCpu,
  diverStorage,
  totalUba,
} from '@server/feature/diver/diver.rules';
import type { Diver } from '@server/feature/diver/diver.schema';

const DIVER_COLUMNS = {
  nom: ({ name }: Diver) => name,
  specialites: ({ specialties: [first] }: Diver) =>
    first ? DIVE_ROLES.indexOf(first) : null,
  uba: totalUba,
  stockage: diverStorage,
  cpu: diverCpu,
};
export type DiverColumn = keyof typeof DIVER_COLUMNS;
export type DiverSort = Sort<DiverColumn>;
export const DIVER_COLUMN_KEYS = Object.keys(DIVER_COLUMNS) as DiverColumn[];

export const DEFAULT_DIVER_SORT: DiverSort = 'nom';

/** By name within the same UBA, storage… */
export const sortDivers = (
  divers: ReadonlyArray<Diver>,
  sort: DiverSort = DEFAULT_DIVER_SORT,
) => sortRows(sortRows(divers, 'nom', DIVER_COLUMNS), sort, DIVER_COLUMNS);
