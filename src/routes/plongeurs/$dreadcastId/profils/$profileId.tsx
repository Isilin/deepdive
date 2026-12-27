import { createFileRoute } from '@tanstack/react-router';

import { ProfilePage } from '@/feature/profile';

const EditProfilePage = () => <ProfilePage {...Route.useParams()} />;

export const Route = createFileRoute(
  '/plongeurs/$dreadcastId/profils/$profileId',
)({ component: EditProfilePage });
