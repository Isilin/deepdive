import { createFileRoute } from '@tanstack/react-router';

import { DiveForm } from '@/feature/dive';
import { PageBody, PageHeader } from '@/ui';

const NewDivePage = () => {
  const { equipe } = Route.useSearch();
  return (
    <>
      <PageHeader title="Nouvelle plongée" />
      <PageBody>
        <DiveForm initialCrewId={equipe} />
      </PageBody>
    </>
  );
};

export const Route = createFileRoute('/plongees/nouvelle')({
  /** Saved team to start from. */
  validateSearch: (search: Record<string, unknown>): { equipe?: string } =>
    typeof search.equipe === 'string' ? { equipe: search.equipe } : {},
  component: NewDivePage,
});
