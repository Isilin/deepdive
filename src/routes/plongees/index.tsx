import { createFileRoute, redirect } from '@tanstack/react-router';

import Routes from '@/utils/routes';

/** The dives are the home page: this address is only guessed. */
export const Route = createFileRoute('/plongees/')({
  beforeLoad: () => {
    throw redirect({ to: Routes.dives, replace: true });
  },
});
