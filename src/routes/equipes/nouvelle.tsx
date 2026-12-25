import { createFileRoute } from '@tanstack/react-router';

import { CrewForm } from '@/feature/crew';
import { PageBody, PageHeader } from '@/ui';

export const Route = createFileRoute('/equipes/nouvelle')({
  component: () => (
    <>
      <PageHeader title="Nouvelle équipe type" subtitle="Vous seul la voyez." />
      <PageBody>
        <CrewForm />
      </PageBody>
    </>
  ),
});
