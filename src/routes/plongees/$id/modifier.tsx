import { createFileRoute } from '@tanstack/react-router';

import { DiveForm, DivePage } from '@/feature/dive';
import { PageBody, PageHeader } from '@/ui';

const EditDivePage = () => {
  const { id } = Route.useParams();
  return (
    <DivePage id={id} managersOnly>
      {(dive) => (
        <>
          <PageHeader title={`Modifier ${dive.name}`} />
          <PageBody>
            <DiveForm dive={dive} />
          </PageBody>
        </>
      )}
    </DivePage>
  );
};

export const Route = createFileRoute('/plongees/$id/modifier')({
  component: EditDivePage,
});
