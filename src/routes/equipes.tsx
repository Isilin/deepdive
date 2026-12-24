import { createFileRoute } from '@tanstack/react-router';

import { PageBody, PageHeader, StatePanel } from '@/ui';

export const Route = createFileRoute('/equipes')({
  component: () => (
    <>
      <PageHeader title="Équipes types" />
      <PageBody>
        <StatePanel title="Aucune équipe enregistrée">
          <p>
            Une équipe type garde des plongeurs et leurs postes, pour les
            rappeler d’une plongée à l’autre.
          </p>
          <p>Ce module n’est pas encore en ligne.</p>
        </StatePanel>
      </PageBody>
    </>
  ),
});
