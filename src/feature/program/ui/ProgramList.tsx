import { Link } from '@tanstack/react-router';

import { formatClass } from '../model/program.format';
import type { ProgramSummary } from '../services/program.api';
import styles from './ProgramList.module.css';

import { Tag } from '@/ui';
import Routes from '@/utils/routes';
import { PROGRAM_SCOPE_LABELS } from '@server/feature/program/program.rules';

/** Programs, one per line; the whole line leads to its sheet. */
export const ProgramList = ({
  programs,
}: {
  programs: ReadonlyArray<ProgramSummary>;
}) => (
  <div className={styles.table}>
    <div className={styles.head} aria-hidden="true">
      <span>Nom</span>
      <span>Type</span>
      <span>Classe</span>
      <span>Portée</span>
      <span>Auteurs</span>
    </div>
    <ul className={styles.list}>
      {programs.map((program) => (
        <li key={program.id}>
          <Link
            to={Routes.program}
            params={{ id: program.id }}
            className={styles.row}
          >
            <span className={styles.name}>
              <span className={styles.title}>{program.name}</span>
              <span className={styles.version}>{program.versionLabel}</span>
              {program.validated ? null : <Tag tone="warning">Non validé</Tag>}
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
          </Link>
        </li>
      ))}
    </ul>
  </div>
);
