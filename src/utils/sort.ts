/** A column to sort by; a leading "-" reverses it. As written in the address. */
export type Sort<K extends string> = K | `-${K}`;

/** Whatever the address holds, only a column that exists comes out. */
export const parseSort = <K extends string>(
  value: unknown,
  keys: ReadonlyArray<K>,
): Sort<K> | undefined =>
  keys
    .flatMap((key): Array<Sort<K>> => [key, `-${key}`])
    .find((sort) => sort === value);

export const isReversed = (sort: string): boolean => sort.startsWith('-');

export const sortKey = <K extends string>(sort: Sort<K>): K =>
  (isReversed(sort) ? sort.slice(1) : sort) as K;

type Value = string | number | null;

const compare = (a: Value, b: Value): number =>
  typeof a === 'number' && typeof b === 'number'
    ? a - b
    : String(a).localeCompare(String(b), 'fr', { numeric: true });

/**
 * Rows in the order of a column. Those with nothing in it come last both
 * ways, and equal ones keep the order they came in.
 */
export const sortRows = <T, K extends string>(
  rows: ReadonlyArray<T>,
  sort: Sort<K>,
  columns: Readonly<Record<K, (row: T) => Value>>,
): T[] => {
  const valueOf = columns[sortKey(sort)];
  const direction = isReversed(sort) ? -1 : 1;
  return [...rows].sort((a, b) => {
    const [left, right] = [valueOf(a), valueOf(b)];
    if (left === null || right === null) {
      return Number(left === null) - Number(right === null);
    }
    return direction * compare(left, right);
  });
};
