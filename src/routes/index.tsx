import { createFileRoute, Link } from '@tanstack/react-router';

import { useAuthUser } from '@/feature/auth';
import { DIVE_COLUMN_KEYS, DiveList, type DiveSort } from '@/feature/dive';
import { useLacksSheet } from '@/feature/diver';
import { DiveInvitations } from '@/feature/invitation';
import { buttonClass, PageBody, PageHeader, Stack, ViewNav } from '@/ui';
import Routes from '@/utils/routes';
import { parseSort } from '@/utils/sort';

interface DivesSearch {
  vue?: 'toutes';
  tri?: DiveSort;
}

const DivesPage = () => {
  const { vue, tri } = Route.useSearch();
  const navigate = Route.useNavigate();
  const user = useAuthUser();
  const lacksSheet = useLacksSheet();
  return (
    <>
      <PageHeader
        title="Plongées"
        actions={
          <Link
            to={Routes.newDive}
            // Their sheet comes first: see DiveList.
            className={buttonClass(lacksSheet ? 'secondary' : 'primary')}
          >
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
        <Stack>
          <DiveInvitations />
          <DiveList
            all={vue === 'toutes'}
            sort={tri}
            onSort={(sort) =>
              void navigate({
                search: (current) => ({ ...current, tri: sort }),
                replace: true,
              })
            }
          />
        </Stack>
      </PageBody>
    </>
  );
};

export const Route = createFileRoute('/')({
  validateSearch: (search: Record<string, unknown>): DivesSearch => ({
    vue: search.vue === 'toutes' ? 'toutes' : undefined,
    tri: parseSort(search.tri, DIVE_COLUMN_KEYS),
  }),
  component: DivesPage,
});
