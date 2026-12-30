import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';

import { crewsQuery, type Crew } from '../services/crew.api';
import styles from './Crew.module.css';

import { useAuthUser } from '@/feature/auth';
import {
  buttonClass,
  ListPanel,
  QueryState,
  rowClass,
  StatePanel,
  Tag,
} from '@/ui';
import Routes from '@/utils/routes';
import { DIVE_ROLE_LABELS } from '@server/feature/diver/diver.rules';

const describe = ({ name, roles }: Crew['members'][number]) => {
  const places = roles.map((role) => DIVE_ROLE_LABELS[role]).join(', ');
  return places ? `${name} (${places})` : name;
};

/** Those the player leads, those they are in, then the others an admin reads. */
const groupCrews = (crews: ReadonlyArray<Crew>, own: string | undefined) => {
  const isOwn = ({ owner }: Crew) => owner.dreadcastId === own;
  return [
    { title: 'Vos équipes', crews: crews.filter(isOwn) },
    {
      title: 'Vous en êtes membre',
      crews: crews.filter((crew) => !isOwn(crew) && crew.own === 'accepted'),
    },
    {
      title: 'Les autres équipes',
      crews: crews.filter((crew) => !isOwn(crew) && crew.own !== 'accepted'),
    },
  ].filter((group) => group.crews.length > 0);
};

export const CrewList = () => {
  const query = useQuery(crewsQuery);
  const own = useAuthUser()?.dreadcastId;
  return (
    <QueryState query={query} loading="Lecture des équipes…">
      {(crews) =>
        crews.length === 0 ? (
          <StatePanel
            title="Aucune équipe"
            actions={
              <Link to={Routes.newCrew} className={buttonClass('primary')}>
                Créer une équipe
              </Link>
            }
          >
            <p>
              Une équipe réunit des plongeurs et leurs postes. Chacun accepte
              une fois, puis entre dans ses plongées sans autre demande. Vous
              pouvez aussi en créer une depuis une plongée.
            </p>
          </StatePanel>
        ) : (
          <div>
            {groupCrews(crews, own).map((group) => (
              <section key={group.title} aria-label={group.title}>
                <h2 className={styles.group}>{group.title}</h2>
                <ListPanel className={styles.list}>
                  {group.crews.map((crew) => (
                    <li key={crew.id}>
                      <CrewRow
                        crew={crew}
                        isOwn={crew.owner.dreadcastId === own}
                      />
                    </li>
                  ))}
                </ListPanel>
              </section>
            ))}
          </div>
        )
      }
    </QueryState>
  );
};

const CrewRow = ({ crew, isOwn }: { crew: Crew; isOwn: boolean }) => {
  const waiting = crew.members.filter(({ status }) => status === 'pending');
  return (
    <Link
      to={Routes.crew}
      params={{ id: crew.id }}
      className={`${rowClass} ${styles.row}`}
    >
      <span className={styles.name} data-subject="">
        {crew.name}{' '}
        {isOwn && waiting.length > 0 ? (
          <Tag>{waiting.length} en attente</Tag>
        ) : null}
      </span>
      <span className={styles.members}>
        {isOwn ? null : `Menée par ${crew.owner.name}. `}
        {crew.members.map(describe).join(', ')}
      </span>
    </Link>
  );
};
