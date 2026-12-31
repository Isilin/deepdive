import { createFileRoute } from '@tanstack/react-router';

import { ProfilePage } from '@/feature/profile';

const NewProfilePage = () => (
  <ProfilePage {...Route.useParams()} diveId={Route.useSearch().plongee} />
);

export const Route = createFileRoute('/plongeurs/$dreadcastId/profils/nouveau')(
  {
    // The dive one came from, to go back to it.
    validateSearch: (
      search: Record<string, unknown>,
    ): { plongee?: string } => ({
      plongee: typeof search.plongee === 'string' ? search.plongee : undefined,
    }),
    component: NewProfilePage,
  },
);
