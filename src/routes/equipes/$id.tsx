import { useQuery } from '@tanstack/react-query';
import { createFileRoute, Link } from '@tanstack/react-router';

import { useAuthUser } from '@/feature/auth';
import { CrewForm, CrewSheet, crewsQuery } from '@/feature/crew';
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
  const isOwn = useAuthUser()?.dreadcastId === crew?.owner.dreadcastId;

  return (
    <>
      <PageHeader
        title={crew?.name ?? 'Équipe'}
        actions={
          crew && isOwn ? (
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
              isOwn ? (
                <CrewForm key={id} crew={crew} />
              ) : (
                <CrewSheet crew={crew} />
              )
            ) : (
              <StatePanel
                title="Équipe introuvable"
                actions={
                  <Link to={Routes.crews} className={buttonClass('primary')}>
                    Retour aux équipes
                  </Link>
                }
              >
                <p>Elle a été supprimée, ou vous n’en faites pas partie.</p>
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
