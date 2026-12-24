import { useQuery } from '@tanstack/react-query';
import { createFileRoute, Link } from '@tanstack/react-router';

import { CrewForm, crewsQuery } from '@/feature/crew';
import {
  buttonClass,
  PageBody,
  PageHeader,
  QueryState,
  StatePanel,
} from '@/ui';
import Routes from '@/utils/routes';

const CrewPage = () => {
  const { id } = Route.useParams();
  const query = useQuery(crewsQuery);
  const crew = query.data?.find((other) => other.id === id);

  return (
    <>
      <PageHeader
        title={crew?.name ?? 'Équipe type'}
        actions={
          crew ? (
            <Link
              to={Routes.newDive}
              search={{ equipe: id }}
              className={buttonClass()}
            >
              Préparer une plongée
            </Link>
          ) : null
        }
      />
      <PageBody>
        <QueryState query={query} loading="Lecture de l’équipe…">
          {() =>
            crew ? (
              <CrewForm key={id} crew={crew} />
            ) : (
              <StatePanel
                title="Équipe type introuvable"
                actions={
                  <Link to={Routes.crews} className={buttonClass('primary')}>
                    Retour aux équipes types
                  </Link>
                }
              >
                <p>
                  Elle a été supprimée, ou elle appartient à un autre joueur.
                </p>
              </StatePanel>
            )
          }
        </QueryState>
      </PageBody>
    </>
  );
};

export const Route = createFileRoute('/equipes/$id')({
  component: CrewPage,
});
