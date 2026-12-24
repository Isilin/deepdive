import { createFileRoute } from '@tanstack/react-router';

import { PageBody, PageHeader, StatePanel } from '@/ui';

export const Route = createFileRoute('/plongeurs')({
  component: () => (
    <>
      <PageHeader title="Plongeurs" />
      <PageBody>
        <StatePanel title="Aucune fiche de plongeur">
          <p>
            Chaque joueur y tiendra sa fiche : persona dans la Matrice, UBA,
            stockage et CPU disponibles.
          </p>
          <p>Ce module n’est pas encore en ligne.</p>
        </StatePanel>
      </PageBody>
    </>
  ),
});
