import { createFileRoute, Link } from '@tanstack/react-router';

import { DivePage, DiveSheet, formatDiveDate } from '@/feature/dive';
import { buttonClass, PageBody, PageHeader } from '@/ui';
import Routes from '@/utils/routes';

const DiveSheetPage = () => {
  const { id } = Route.useParams();
  return (
    <DivePage id={id}>
      {(dive) => (
        <>
          <PageHeader
            title={dive.name}
            subtitle={formatDiveDate(dive.scheduledAt)}
            actions={
              dive.access.manage ? (
                <Link
                  to={Routes.editDive}
                  params={{ id }}
                  className={buttonClass('primary')}
                >
                  Modifier la plongée
                </Link>
              ) : null
            }
          />
          <PageBody>
            <DiveSheet dive={dive} />
          </PageBody>
        </>
      )}
    </DivePage>
  );
};

export const Route = createFileRoute('/plongees/$id/')({
  component: DiveSheetPage,
});
