import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { useState } from 'react';

import { diversQuery, type Diver } from '../services/diver.api';
import styles from './Diver.module.css';

import {
  Avatar,
  Button,
  buttonClass,
  QueryState,
  StatePanel,
  TextInput,
} from '@/ui';
import Routes from '@/utils/routes';
import { matchesSearch } from '@/utils/text';
import {
  DIVE_ROLE_LABELS,
  diverCpu,
  diverStorage,
} from '@server/feature/diver/diver.rules';

export const DiverList = () => {
  const query = useQuery(diversQuery);
  const [search, setSearch] = useState('');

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
              <p>Personne n’a encore déclaré sa persona. Ouvrez la voie.</p>
            </StatePanel>
          );
        }
        const shown = divers.filter(({ persona, name }) =>
          matchesSearch(search, [persona, name]),
        );
        return (
          <>
            <search className={styles.search}>
              <TextInput
                type="search"
                aria-label="Chercher un plongeur"
                placeholder="Persona ou nom"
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
                <p>Aucune persona ni aucun nom ne répond à « {search} ».</p>
              </StatePanel>
            ) : (
              <ul className={styles.list}>
                {shown.map((diver) => (
                  <DiverRow key={diver.dreadcastId} diver={diver} />
                ))}
              </ul>
            )}
          </>
        );
      }}
    </QueryState>
  );
};

const DiverRow = ({ diver }: { diver: Diver }) => (
  <li>
    <Link
      to={Routes.diver}
      params={{ dreadcastId: diver.dreadcastId }}
      className={styles.row}
    >
      <Avatar name={diver.persona} url={diver.avatarUrl} />
      <span className={styles.identity}>
        <span className={styles.persona}>{diver.persona}</span>
        <span className={styles.name}>{diver.name}</span>
      </span>
      <span className={styles.specialties}>
        {diver.specialties.map((role) => DIVE_ROLE_LABELS[role]).join(', ')}
      </span>
      <span className={styles.capacity}>
        <span>
          Stockage <b>{diverStorage(diver)}</b>
        </span>
        <span>
          CPU <b>{diverCpu(diver)}</b>
        </span>
      </span>
    </Link>
  </li>
);
