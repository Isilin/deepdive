import { createFileRoute, redirect } from '@tanstack/react-router';

import Routes from '@/utils/routes';
import { diverSheet } from '@/utils/sheets';

/** Links from before the side panel. */
export const Route = createFileRoute('/plongeurs/$dreadcastId/')({
  beforeLoad: ({ params }) => {
    throw redirect({
      to: Routes.divers,
      search: diverSheet(params.dreadcastId),
      replace: true,
    });
  },
});
