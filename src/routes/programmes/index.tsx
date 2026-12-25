import { createFileRoute, Link } from '@tanstack/react-router';

import { useAuthUser } from '@/feature/auth';
import { parseProgramFilters, ProgramCatalogue } from '@/feature/program';
import { buttonClass, PageBody, PageHeader } from '@/ui';
import Routes from '@/utils/routes';

const ProgramsPage = () => {
  const filters = Route.useSearch();
  const navigate = Route.useNavigate();
  const user = useAuthUser();

  return (
    <>
      <PageHeader
        title="Programmes"
        actions={
          <>
            {user?.role === 'admin' ? (
              <Link to={Routes.programAuthors} className={buttonClass()}>
                Rattacher les auteurs
              </Link>
            ) : null}
            <Link to={Routes.newProgram} className={buttonClass('primary')}>
              Nouveau programme
            </Link>
          </>
        }
      />
      <PageBody>
        <ProgramCatalogue
          filters={filters}
          onChange={(search) => void navigate({ search, replace: true })}
        />
      </PageBody>
    </>
  );
};

export const Route = createFileRoute('/programmes/')({
  validateSearch: parseProgramFilters,
  component: ProgramsPage,
});
