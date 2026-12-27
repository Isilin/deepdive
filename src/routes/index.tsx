import { createFileRoute, Link } from '@tanstack/react-router';

import { useAuthUser } from '@/feature/auth';
import { DiveList } from '@/feature/dive';
import { buttonClass, PageBody, PageHeader, ViewNav } from '@/ui';
import Routes from '@/utils/routes';

const DivesPage = () => {
  const { vue } = Route.useSearch();
  const user = useAuthUser();
  return (
    <>
      <PageHeader
        title="Plongées"
        actions={
          <Link to={Routes.newDive} className={buttonClass('primary')}>
            Nouvelle plongée
          </Link>
        }
      />
      <PageBody>
        {user?.role === 'admin' ? (
          <ViewNav
            label="Journaux"
            views={[
              { label: 'Mes plongées', to: Routes.dives, isCurrent: !vue },
              {
                label: 'Toutes les plongées',
                to: Routes.dives,
                search: { vue: 'toutes' },
                isCurrent: vue === 'toutes',
              },
            ]}
          />
        ) : null}
        <DiveList all={vue === 'toutes'} />
      </PageBody>
    </>
  );
};

export const Route = createFileRoute('/')({
  validateSearch: (search: Record<string, unknown>): { vue?: 'toutes' } =>
    search.vue === 'toutes' ? { vue: 'toutes' } : {},
  component: DivesPage,
});
