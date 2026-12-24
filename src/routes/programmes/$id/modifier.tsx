import { createFileRoute } from '@tanstack/react-router';

import { ProgramForm, ProgramPage } from '@/feature/program';
import { PageBody, PageHeader } from '@/ui';

const EditProgramPage = () => {
  const { id } = Route.useParams();
  return (
    <ProgramPage id={id} editorsOnly>
      {(program) => (
        <>
          <PageHeader
            title={`Corriger ${program.name}`}
            subtitle={`Vous corrigez la ${program.versionLabel}. S’il change de comportement, publiez plutôt une nouvelle version.`}
          />
          <PageBody>
            <ProgramForm mode="edit" program={program} />
          </PageBody>
        </>
      )}
    </ProgramPage>
  );
};

export const Route = createFileRoute('/programmes/$id/modifier')({
  component: EditProgramPage,
});
