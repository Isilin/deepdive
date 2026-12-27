import { createFileRoute } from '@tanstack/react-router';

import { ProfilePage } from '@/feature/profile';

const NewProfilePage = () => <ProfilePage {...Route.useParams()} />;

export const Route = createFileRoute('/plongeurs/$dreadcastId/profils/nouveau')(
  { component: NewProfilePage },
);
