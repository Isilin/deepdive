import { createFileRoute } from '@tanstack/react-router';

import { SharedDive } from '@/feature/record';

const SharedDivePage = () => {
  const { token } = Route.useParams();
  return <SharedDive token={token} />;
};

export const Route = createFileRoute('/partage/$token')({
  staticData: { isPublic: true },
  component: SharedDivePage,
});
