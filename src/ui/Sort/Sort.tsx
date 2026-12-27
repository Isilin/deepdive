import { Button } from '../Button';
import { SelectInput } from '../Field';
import { ArrowIcon } from '../Icon';
import styles from './Sort.module.css';

import { isReversed, sortKey, type Sort } from '@/utils/sort';

interface SortProps<K extends string> {
  columns: ReadonlyArray<{ key: K; label: string }>;
  /** None: the list keeps an order of its own. */
  sort: Sort<K> | undefined;
  onSort: (sort: Sort<K> | undefined) => void;
  className?: string;
}

const DIRECTIONS = { up: 'croissant', down: 'décroissant' };

const directionOf = (sort: string) =>
  isReversed(sort) ? DIRECTIONS.down : DIRECTIONS.up;

/**
 * Titles of the columns: a first click sorts by one, a second one reverses.
 * The list gives its own grid by `className`.
 */
export const SortHead = <K extends string>({
  columns,
  sort,
  onSort,
  className,
}: SortProps<K>) => (
  <div className={className}>
    {columns.map(({ key, label }) => {
      const isCurrent = sort !== undefined && sortKey(sort) === key;
      return (
        <button
          key={key}
          type="button"
          className={styles.column}
          data-column={key}
          aria-label={`Trier par : ${label}${isCurrent ? `, ${directionOf(sort)}` : ''}`}
          aria-pressed={isCurrent}
          onClick={() => onSort(sort === key ? `-${key}` : key)}
        >
          {label}
          {isCurrent ? (
            <ArrowIcon data-reversed={isReversed(sort) || undefined} />
          ) : null}
        </button>
      );
    })}
  </div>
);

/** The same choice where the columns have no room: a list, and a direction. */
export const SortMenu = <K extends string>({
  columns,
  sort,
  onSort,
  className,
  unsorted,
}: SortProps<K> & {
  /** Name of the list's own order, when it has one. */
  unsorted?: string;
}) => (
  <div className={[styles.menu, className].filter(Boolean).join(' ')}>
    <SelectInput
      aria-label="Trier par"
      value={sort ? sortKey(sort) : ''}
      onChange={(event) =>
        onSort(columns.find(({ key }) => key === event.target.value)?.key)
      }
    >
      {unsorted ? <option value="">Trier par : {unsorted}</option> : null}
      {columns.map(({ key, label }) => (
        <option key={key} value={key}>
          Trier par : {label}
        </option>
      ))}
    </SelectInput>
    {sort ? (
      <Button
        aria-label={`Ordre ${directionOf(sort)}, inverser`}
        onClick={() =>
          onSort(isReversed(sort) ? sortKey(sort) : `-${sortKey(sort)}`)
        }
      >
        <ArrowIcon data-reversed={isReversed(sort) || undefined} />
      </Button>
    ) : null}
  </div>
);
