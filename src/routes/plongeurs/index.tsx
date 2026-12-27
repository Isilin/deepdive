import { useQuery } from '@tanstack/react-query';
import { createFileRoute, Link } from '@tanstack/react-router';

import { useAuthUser } from '@/feature/auth';
import {
  DIVER_COLUMN_KEYS,
  DiverList,
  diversQuery,
  type DiverSort,
} from '@/feature/diver';
import { buttonClass, PageBody, PageHeader, SheetLink } from '@/ui';
import Routes from '@/utils/routes';
import { parseSort } from '@/utils/sort';

const DiversPage = () => {
  const user = useAuthUser();
  const { tri } = Route.useSearch();
  const navigate = Route.useNavigate();
  const { data: divers } = useQuery(diversQuery);
  const hasSheet = divers?.some(
    ({ dreadcastId }) => dreadcastId === user?.dreadcastId,
  );

  return (
    <>
      <PageHeader
        title="Plongeurs"
        actions={
          !divers || divers.length === 0 || !user ? null : hasSheet ? (
            <SheetLink
              diver={user.dreadcastId}
              className={buttonClass('primary')}
            >
              Ma fiche
            </SheetLink>
          ) : (
            <Link to={Routes.ownDiver} className={buttonClass('primary')}>
              Créer ma fiche
            </Link>
          )
        }
      />
      <PageBody>
        <DiverList
          sort={tri}
          onSort={(sort) =>
            void navigate({
              search: (current) => ({ ...current, tri: sort }),
              replace: true,
            })
          }
        />
      </PageBody>
    </>
  );
};

export const Route = createFileRoute('/plongeurs/')({
  validateSearch: (search: Record<string, unknown>): { tri?: DiverSort } => ({
    tri: parseSort(search.tri, DIVER_COLUMN_KEYS),
  }),
  component: DiversPage,
});
