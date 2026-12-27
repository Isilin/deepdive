import { createFileRoute } from '@tanstack/react-router';

import { CrewForm } from '@/feature/crew';
import { PageBody, PageHeader } from '@/ui';

export const Route = createFileRoute('/equipes/nouvelle')({
  component: () => (
    <>
      <PageHeader
        title="Nouvelle équipe"
        subtitle="Vous seul la modifiez. Ses membres la voient."
      />
      <PageBody>
        <CrewForm />
      </PageBody>
    </>
  ),
});
