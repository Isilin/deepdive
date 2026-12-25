import { createFileRoute, Link } from '@tanstack/react-router';

import { DiveList } from '@/feature/dive';
import { buttonClass, PageBody, PageHeader } from '@/ui';
import Routes from '@/utils/routes';

export const Route = createFileRoute('/')({
  component: () => (
    <>
      <PageHeader
        title="Plongées"
        actions={
          <Link to={Routes.newDive} className={buttonClass('primary')}>
            Nouvelle plongée
          </Link>
        }
      />
      <PageBody>
        <DiveList />
      </PageBody>
    </>
  ),
});
