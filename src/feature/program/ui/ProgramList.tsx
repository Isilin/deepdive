import type { ProgramColumn, ProgramSort } from '../model/program.filters';
import { formatClass } from '../model/program.format';
import type { ProgramSummary } from '../services/program.api';
import styles from './ProgramList.module.css';

import { rowClass, SheetLink, SortHead, SortMenu, Tag } from '@/ui';
import { useGlide } from '@/utils/glide';
import { PROGRAM_SCOPE_LABELS } from '@server/feature/program/program.rules';

const COLUMNS: ReadonlyArray<{ key: ProgramColumn; label: string }> = [
  { key: 'nom', label: 'Nom' },
  { key: 'type', label: 'Type' },
  { key: 'classe', label: 'Classe' },
  { key: 'portee', label: 'Portée' },
  { key: 'auteurs', label: 'Auteurs' },
];

interface ProgramListProps {
  programs: ReadonlyArray<ProgramSummary>;
  sort?: ProgramSort;
  /** Without it, the list keeps the order it is given. */
  onSort?: (sort: ProgramSort | undefined) => void;
}

/** Programs, one per line; the whole line opens its sheet. */
export const ProgramList = ({ programs, sort, onSort }: ProgramListProps) => {
  const list = useGlide<HTMLUListElement>(sort);
  return (
    <div className={styles.table}>
      {onSort ? (
        <>
          <SortHead
            columns={COLUMNS}
            sort={sort}
            onSort={onSort}
            className={styles.head}
          />
          <SortMenu
            columns={COLUMNS}
            sort={sort}
            onSort={onSort}
            className={styles.sort}
          />
        </>
      ) : null}
      <ul className={styles.list} ref={list}>
        {programs.map((program) => (
          <li key={program.id}>
            <SheetLink
              program={program.id}
              className={`${rowClass} ${styles.row}`}
            >
              <span className={styles.name}>
                <span className={styles.title} data-subject="">
                  {program.name}
                </span>
                <span className={styles.version}>{program.versionLabel}</span>
                {program.validated ? null : (
                  <Tag tone="warning">Non validé</Tag>
                )}
                {program.relation === 'given' ? <Tag>Donné</Tag> : null}
              </span>
              <span className={styles.type}>{program.type}</span>
              <span className={styles.class}>
                <span className={styles.word}>Classe </span>
                {formatClass(program)}
                {program.classMin === null ? null : (
                  <span className={styles.cost}>, coûte {program.class}</span>
                )}
              </span>
              <span className={styles.scope}>
                {program.scope ? PROGRAM_SCOPE_LABELS[program.scope] : ''}
              </span>
              <span className={styles.authors}>
                {program.authors.map(({ name }) => name).join(', ')}
              </span>
            </SheetLink>
          </li>
        ))}
      </ul>
    </div>
  );
};
