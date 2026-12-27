import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import type { ReactNode } from 'react';

import {
  diverQuery,
  type Diver,
  type DiverSheet as DiverSheetData,
} from '../services/diver.api';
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
        query.data?.diver && query.data.access.edit ? (
          <EditLink dreadcastId={dreadcastId} isOwn={isOwn}>
            {isOwn ? 'Modifier ma fiche' : 'Modifier la fiche'}
          </EditLink>
        ) : null
      }
    >
      <QueryState query={query} loading="Lecture de la fiche…">
        {(sheet) =>
          sheet?.diver ? (
            <Stack>
              <Details diver={sheet.diver} />
              <Profiles profiles={sheet.profiles} />
              {programs}
            </Stack>
          ) : (
            <StatePanel
              title="Aucune fiche à cette adresse"
              actions={
                sheet?.access.edit ? (
                  <EditLink dreadcastId={dreadcastId} isOwn={isOwn}>
                    {isOwn ? 'Créer ma fiche' : 'Remplir sa fiche'}
                  </EditLink>
                ) : (
                  <Link to={Routes.divers} className={buttonClass('primary')}>
                    Voir les plongeurs
                  </Link>
                )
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

const EditLink = ({
  dreadcastId,
  isOwn,
  children,
}: {
  dreadcastId: string;
  isOwn: boolean;
  children: ReactNode;
}) =>
  isOwn ? (
    <Link to={Routes.ownDiver} className={buttonClass('primary')}>
      {children}
    </Link>
  ) : (
    <Link
      to={Routes.editDiver}
      params={{ dreadcastId }}
      className={buttonClass('primary')}
    >
      {children}
    </Link>
  );

/** For the diver and those who may change their sheet: empty for the rest. */
const Profiles = ({ profiles }: Pick<DiverSheetData, 'profiles'>) =>
  profiles.length === 0 ? null : (
    <Panel title="Profils">
      <ul className={styles.profiles}>
        {profiles.map(({ id, name, role, isFavorite }) => (
          <li key={id}>
            <b>{name}</b>
            {role ? <Tag>{DIVE_ROLE_LABELS[role]}</Tag> : null}
            {isFavorite ? <Tag tone="success">Favori</Tag> : null}
          </li>
        ))}
      </ul>
    </Panel>
  );

const Details = ({ diver }: { diver: Diver }) => (
  <>
    <Panel title="Plongeur">
      <div className={styles.portrait}>
        <PlayerAvatar name={diver.name} size="lg" />
        {diver.role ? (
          <p>
            Poste favori : <Tag>{DIVE_ROLE_LABELS[diver.role]}</Tag>
          </p>
        ) : (
          <p className={styles.muted}>Aucun poste favori.</p>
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
