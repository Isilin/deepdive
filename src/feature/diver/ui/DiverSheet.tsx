import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import type { ReactNode } from 'react';

import { diverQuery, type Diver } from '../services/diver.api';
import styles from './Diver.module.css';

import { useAuthUser } from '@/feature/auth';
import {
  Avatar,
  buttonClass,
  Facts,
  Panel,
  PlayerAvatar,
  QueryState,
  Sheet,
  Stack,
  StatePanel,
  Tag,
} from '@/ui';
import Routes from '@/utils/routes';
import {
  DIVE_ROLE_LABELS,
  diverCpu,
  diverStorage,
  totalUba,
} from '@server/feature/diver/diver.rules';

const classes = (count: number) =>
  `${count} ${count > 1 ? 'classes' : 'classe'}`;

/** The sheet of a diver, in the side panel. */
export const DiverSheet = ({
  dreadcastId,
  programs,
}: {
  dreadcastId: string;
  /** Those of the diver, under the rest. */
  programs: ReactNode;
}) => {
  const query = useQuery(diverQuery(dreadcastId));
  const isOwn = useAuthUser()?.dreadcastId === dreadcastId;
  return (
    <Sheet
      title={query.data?.name ?? 'Plongeur'}
      subtitle={query.data ? `ID ${dreadcastId}` : null}
      actions={
        isOwn && query.data ? (
          <Link to={Routes.ownDiver} className={buttonClass('primary')}>
            Modifier ma fiche
          </Link>
        ) : null
      }
    >
      <QueryState query={query} loading="Lecture de la fiche…">
        {(diver) =>
          diver ? (
            <Stack>
              <Details diver={diver} />
              {programs}
            </Stack>
          ) : (
            <StatePanel
              title="Aucune fiche à cette adresse"
              actions={
                <Link
                  to={isOwn ? Routes.ownDiver : Routes.divers}
                  className={buttonClass('primary')}
                >
                  {isOwn ? 'Créer ma fiche' : 'Voir les plongeurs'}
                </Link>
              }
            >
              <p>Ce joueur n’a pas encore rempli sa fiche.</p>
            </StatePanel>
          )
        }
      </QueryState>
    </Sheet>
  );
};

const Details = ({ diver }: { diver: Diver }) => (
  <>
    <Panel title="Profil">
      <div className={styles.portrait}>
        <PlayerAvatar name={diver.name} size="lg" />
        {diver.specialties.length > 0 ? (
          <ul className={styles.roles} aria-label="Spécialités">
            {diver.specialties.map((role) => (
              <li key={role}>
                <Tag>{DIVE_ROLE_LABELS[role]}</Tag>
              </li>
            ))}
          </ul>
        ) : (
          <p className={styles.muted}>Aucune spécialité déclarée.</p>
        )}
      </div>
    </Panel>
    {diver.persona === null ? null : (
      <Panel title="Persona">
        <div className={styles.portrait}>
          <Avatar name={diver.persona} url={diver.avatarUrl} size="md" />
          <b>{diver.persona}</b>
        </div>
        <p className={styles.secret}>
          Secrète : dans l’équipe, seul l’opérateur la voit, le temps d’une
          plongée.
        </p>
      </Panel>
    )}
    <Panel title="Capacités">
      <Facts
        items={[
          { label: 'Stockage', value: classes(diverStorage(diver)) },
          { label: 'CPU', value: classes(diverCpu(diver)) },
          { label: 'UBA total', value: totalUba(diver) },
          { label: 'UBA naturels', value: diver.naturalUba },
          { label: 'Bonus d’équipement', value: `+${diver.equipmentUba}` },
        ]}
      />
    </Panel>
  </>
);
