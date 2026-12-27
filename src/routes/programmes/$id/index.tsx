import { createFileRoute, redirect } from '@tanstack/react-router';

import Routes from '@/utils/routes';
import { programSheet } from '@/utils/sheets';

/** Links from before the side panel. */
export const Route = createFileRoute('/programmes/$id/')({
  beforeLoad: ({ params }) => {
    throw redirect({
      to: Routes.programs,
      search: programSheet(params.id),
      replace: true,
    });
  },
});
