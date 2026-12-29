import { createFileRoute } from '@tanstack/react-router';

import { DiveForm, DivePage } from '@/feature/dive';
import { PageBody, PageHeader } from '@/ui';

const NewDivePage = () => {
  const { equipe, plongee } = Route.useSearch();
  if (plongee) {
    return (
      <DivePage id={plongee} managersOnly>
        {(source) => (
          <>
            <PageHeader
              title="Plongée semblable"
              subtitle={`Reprise de «\u00A0${source.name}\u00A0»`}
            />
            <PageBody>
              <DiveForm key={source.id} source={source} />
            </PageBody>
          </>
        )}
      </DivePage>
    );
  }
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
  /** Saved team or former dive to start from. */
  validateSearch: ({
    equipe,
    plongee,
  }: Record<string, unknown>): { equipe?: string; plongee?: string } => ({
    ...(typeof equipe === 'string' ? { equipe } : {}),
    ...(typeof plongee === 'string' ? { plongee } : {}),
  }),
  component: NewDivePage,
});
