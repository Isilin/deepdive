import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';

import { crewsQuery, type Crew } from '../services/crew.api';
import styles from './Crew.module.css';

import { buttonClass, QueryState, StatePanel } from '@/ui';
import Routes from '@/utils/routes';
import { DIVE_ROLE_LABELS } from '@server/feature/diver/diver.rules';

const describe = ({ persona, name, roles }: Crew['members'][number]) => {
  const places = roles.map((role) => DIVE_ROLE_LABELS[role]).join(', ');
  return places ? `${persona ?? name} (${places})` : (persona ?? name);
};

export const CrewList = () => {
  const query = useQuery(crewsQuery);
  return (
    <QueryState query={query} loading="Lecture des équipes…">
      {(crews) =>
        crews.length === 0 ? (
          <StatePanel
            title="Aucune équipe enregistrée"
            actions={
              <Link to={Routes.newCrew} className={buttonClass('primary')}>
                Créer une équipe type
              </Link>
            }
          >
            <p>
              Une équipe type garde des plongeurs et leurs postes, pour les
              rappeler d’une plongée à l’autre. Vous pouvez aussi en garder une
              depuis une plongée.
            </p>
          </StatePanel>
        ) : (
          <ul className={styles.list}>
            {crews.map((crew) => (
              <li key={crew.id}>
                <Link
                  to={Routes.crew}
                  params={{ id: crew.id }}
                  className={styles.row}
                >
                  <span className={styles.name}>{crew.name}</span>
                  <span className={styles.members}>
                    {crew.members.map(describe).join(', ')}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )
      }
    </QueryState>
  );
};
