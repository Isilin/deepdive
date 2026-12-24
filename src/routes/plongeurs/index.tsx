import { useQuery } from '@tanstack/react-query';
import { createFileRoute, Link } from '@tanstack/react-router';

import { useAuthUser } from '@/feature/auth';
import { DiverList, diversQuery } from '@/feature/diver';
import { buttonClass, PageBody, PageHeader } from '@/ui';
import Routes from '@/utils/routes';

const DiversPage = () => {
  const user = useAuthUser();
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
            <Link
              to={Routes.diver}
              params={{ dreadcastId: user.dreadcastId }}
              className={buttonClass('primary')}
            >
              Ma fiche
            </Link>
          ) : (
            <Link to={Routes.ownDiver} className={buttonClass('primary')}>
              Créer ma fiche
            </Link>
          )
        }
      />
      <PageBody>
        <DiverList />
      </PageBody>
    </>
  );
};

export const Route = createFileRoute('/plongeurs/')({
  component: DiversPage,
});
