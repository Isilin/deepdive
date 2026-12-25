import { createFileRoute, Link } from '@tanstack/react-router';

import { CrewList } from '@/feature/crew';
import { buttonClass, PageBody, PageHeader } from '@/ui';
import Routes from '@/utils/routes';

export const Route = createFileRoute('/equipes/')({
  component: () => (
    <>
      <PageHeader
        title="Équipes types"
        actions={
          <Link to={Routes.newCrew} className={buttonClass('primary')}>
            Nouvelle équipe type
          </Link>
        }
      />
      <PageBody>
        <CrewList />
      </PageBody>
    </>
  ),
});
