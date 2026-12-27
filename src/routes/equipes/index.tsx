import { createFileRoute, Link } from '@tanstack/react-router';

import { CrewList } from '@/feature/crew';
import { CrewInvitations } from '@/feature/invitation';
import { buttonClass, PageBody, PageHeader, Stack } from '@/ui';
import Routes from '@/utils/routes';

export const Route = createFileRoute('/equipes/')({
  component: () => (
    <>
      <PageHeader
        title="Équipes"
        actions={
          <Link to={Routes.newCrew} className={buttonClass('primary')}>
            Nouvelle équipe
          </Link>
        }
      />
      <PageBody>
        <Stack>
          <CrewInvitations />
          <CrewList />
        </Stack>
      </PageBody>
    </>
  ),
});
