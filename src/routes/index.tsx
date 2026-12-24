import { createFileRoute } from '@tanstack/react-router';

import { PageBody, PageHeader, StatePanel } from '@/ui';

export const Route = createFileRoute('/')({
  component: () => (
    <>
      <PageHeader title="Plongées" />
      <PageBody>
        <StatePanel title="Aucune plongée au journal">
          <p>
            Ici se prépareront vos plongées : date, briefing, équipe, postes et
            programmes embarqués. Le direct s’ouvrira depuis chacune d’elles.
          </p>
          <p>Ce module n’est pas encore en ligne.</p>
        </StatePanel>
      </PageBody>
    </>
  ),
});
