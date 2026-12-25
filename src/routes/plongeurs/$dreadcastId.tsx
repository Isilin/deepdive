import { useQuery } from '@tanstack/react-query';
import { createFileRoute, Link } from '@tanstack/react-router';

import styles from './-diver.module.css';

import { useAuthUser } from '@/feature/auth';
import { diverQuery, DiverSheet } from '@/feature/diver';
import { ProgramList, programsQuery } from '@/feature/program';
import {
  buttonClass,
  PageBody,
  PageHeader,
  Panel,
  QueryState,
  StatePanel,
} from '@/ui';
import Routes from '@/utils/routes';

/** What the diver wrote; on one's own sheet, also what one was given. */
const DiverPrograms = ({
  dreadcastId,
  isOwn,
}: {
  dreadcastId: string;
  isOwn: boolean;
}) => {
  const query = useQuery(programsQuery);
  return (
    <QueryState query={query} loading="Lecture des programmes…">
      {(programs) => {
        const shown = programs.filter((program) =>
          isOwn
            ? program.relation !== null
            : program.authors.some(
                (author) => author.dreadcastId === dreadcastId,
              ),
        );
        return shown.length > 0 ? (
          <section className={styles.programs}>
            <h2>Programmes</h2>
            <ProgramList programs={shown} />
          </section>
        ) : (
          <Panel title="Programmes">
            <p>
              {isOwn
                ? 'Vous n’avez encore ni écrit ni reçu de programme.'
                : 'Aucun programme de ce plongeur que vous puissiez lire.'}
            </p>
          </Panel>
        );
      }}
    </QueryState>
  );
};

const DiverPage = () => {
  const { dreadcastId } = Route.useParams();
  const user = useAuthUser();
  const isOwn = user?.dreadcastId === dreadcastId;
  const query = useQuery(diverQuery(dreadcastId));

  return (
    <>
      <PageHeader
        title={query.data?.persona ?? 'Plongeur'}
        subtitle={
          query.data
            ? `Persona de ${query.data.name}, ID ${query.data.dreadcastId}`
            : undefined
        }
        actions={
          isOwn && query.data ? (
            <Link to={Routes.ownDiver} className={buttonClass('primary')}>
              Modifier ma fiche
            </Link>
          ) : null
        }
      />
      <PageBody>
        <QueryState query={query} loading="Lecture de la fiche…">
          {(diver) =>
            diver ? (
              <DiverSheet
                diver={diver}
                programs={
                  <DiverPrograms dreadcastId={dreadcastId} isOwn={isOwn} />
                }
              />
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
                <p>Ce joueur n’a pas encore déclaré sa persona.</p>
              </StatePanel>
            )
          }
        </QueryState>
      </PageBody>
    </>
  );
};

export const Route = createFileRoute('/plongeurs/$dreadcastId')({
  component: DiverPage,
});
