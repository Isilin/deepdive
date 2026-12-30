import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { useState } from 'react';

import {
  DEFAULT_DIVER_SORT,
  sortDivers,
  type DiverColumn,
  type DiverSort,
} from '../model/diver.list';
import { diversQuery, type Diver } from '../services/diver.api';
import styles from './Diver.module.css';

import {
  Button,
  buttonClass,
  PlayerAvatar,
  QueryState,
  rowClass,
  SheetLink,
  SortHead,
  SortMenu,
  StatePanel,
  TextInput,
} from '@/ui';
import { useGlide } from '@/utils/glide';
import Routes from '@/utils/routes';
import { matchesSearch } from '@/utils/text';
import {
  DIVE_ROLE_LABELS,
  diverCpu,
  diverStorage,
  totalUba,
} from '@server/feature/diver/diver.rules';

const COLUMNS: ReadonlyArray<{ key: DiverColumn; label: string }> = [
  { key: 'nom', label: 'Nom' },
  { key: 'poste', label: 'Poste favori' },
  { key: 'uba', label: 'UBA' },
  { key: 'stockage', label: 'Stockage' },
  { key: 'cpu', label: 'CPU' },
];

interface DiverListProps {
  sort?: DiverSort;
  onSort: (sort: DiverSort | undefined) => void;
}

export const DiverList = ({
  sort = DEFAULT_DIVER_SORT,
  onSort,
}: DiverListProps) => {
  const query = useQuery(diversQuery);
  const [search, setSearch] = useState('');
  const list = useGlide<HTMLUListElement>(sort);

  return (
    <QueryState query={query} loading="Lecture des fiches…">
      {(divers) => {
        if (divers.length === 0) {
          return (
            <StatePanel
              title="Aucune fiche de plongeur"
              actions={
                <Link to={Routes.ownDiver} className={buttonClass('primary')}>
                  Créer ma fiche
                </Link>
              }
            >
              <p>Personne n’a encore rempli sa fiche. Ouvrez la voie.</p>
            </StatePanel>
          );
        }
        const shown = divers.filter(({ persona, name }) =>
          matchesSearch(search, [name, persona ?? '']),
        );
        return (
          <>
            <search className={styles.search}>
              <TextInput
                type="search"
                aria-label="Chercher un plongeur"
                placeholder="Nom"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
              <output className={styles.count}>
                {shown.length} {shown.length > 1 ? 'plongeurs' : 'plongeur'}
              </output>
            </search>
            {shown.length === 0 ? (
              <StatePanel
                title="Signal introuvable"
                actions={
                  <Button onClick={() => setSearch('')}>
                    Effacer la recherche
                  </Button>
                }
              >
                <p>Aucun nom ne répond à « {search} ».</p>
              </StatePanel>
            ) : (
              <div className={styles.table}>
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
                <ul className={styles.list} ref={list}>
                  {sortDivers(shown, sort).map((diver) => (
                    <DiverRow key={diver.dreadcastId} diver={diver} />
                  ))}
                </ul>
              </div>
            )}
          </>
        );
      }}
    </QueryState>
  );
};

const DiverRow = ({ diver }: { diver: Diver }) => (
  <li>
    <SheetLink
      diver={diver.dreadcastId}
      className={`${rowClass} ${styles.row}`}
    >
      <PlayerAvatar name={diver.name} />
      <span className={styles.identity}>
        <span className={styles.name} data-subject="">
          {diver.name}
        </span>
        <span className={styles.persona}>{diver.persona}</span>
      </span>
      <span className={styles.role}>
        {diver.role && DIVE_ROLE_LABELS[diver.role]}
      </span>
      <span className={styles.capacity}>
        <span>
          <span className={styles.word}>UBA </span>
          <b>{totalUba(diver)}</b>
        </span>
        <span>
          <span className={styles.word}>Stockage </span>
          <b>{diverStorage(diver)}</b>
        </span>
        <span>
          <span className={styles.word}>CPU </span>
          <b>{diverCpu(diver)}</b>
        </span>
      </span>
    </SheetLink>
  </li>
);
