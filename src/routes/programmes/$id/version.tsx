import { createFileRoute } from '@tanstack/react-router';

import { ProgramForm, ProgramPage } from '@/feature/program';
import { PageBody, PageHeader } from '@/ui';

const NewVersionPage = () => {
  const { id } = Route.useParams();
  return (
    <ProgramPage id={id} editorsOnly>
      {(program) => (
        <>
          <PageHeader
            title={`Nouvelle version de ${program.name}`}
            subtitle={`Elle part de la ${program.versionLabel}, qui restera lisible sur la fiche.`}
          />
          <PageBody>
            <ProgramForm mode="publish" program={program} />
          </PageBody>
        </>
      )}
    </ProgramPage>
  );
};

export const Route = createFileRoute('/programmes/$id/version')({
  component: NewVersionPage,
});
