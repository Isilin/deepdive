import { createFileRoute } from '@tanstack/react-router';

import { ProgramForm } from '@/feature/program';
import { PageBody, PageHeader } from '@/ui';

export const Route = createFileRoute('/programmes/nouveau')({
  component: () => (
    <>
      <PageHeader title="Nouveau programme" />
      <PageBody>
        <ProgramForm mode="create" />
      </PageBody>
    </>
  ),
});
