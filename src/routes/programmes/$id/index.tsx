import { createFileRoute, Link } from '@tanstack/react-router';

import { formatClass, ProgramPage, ProgramSheet } from '@/feature/program';
import { buttonClass, PageBody, PageHeader } from '@/ui';
import Routes from '@/utils/routes';

const ProgramSheetPage = () => {
  const { id } = Route.useParams();
  return (
    <ProgramPage id={id}>
      {(program) => (
        <>
          <PageHeader
            title={program.name}
            subtitle={`${program.type}, classe ${formatClass(program)}, ${program.versionLabel}`}
            actions={
              program.canEdit ? (
                <>
                  <Link
                    to={Routes.editProgram}
                    params={{ id }}
                    className={buttonClass()}
                  >
                    Corriger
                  </Link>
                  <Link
                    to={Routes.newVersion}
                    params={{ id }}
                    className={buttonClass('primary')}
                  >
                    Nouvelle version
                  </Link>
                </>
              ) : null
            }
          />
          <PageBody>
            <ProgramSheet program={program} />
          </PageBody>
        </>
      )}
    </ProgramPage>
  );
};

export const Route = createFileRoute('/programmes/$id/')({
  component: ProgramSheetPage,
});
