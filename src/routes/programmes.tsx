import { createFileRoute } from '@tanstack/react-router';

import { PageBody, PageHeader, StatePanel } from '@/ui';

export const Route = createFileRoute('/programmes')({
  component: () => (
    <>
      <PageHeader title="Programmes" />
      <PageBody>
        <StatePanel title="Catalogue vide">
          <p>
            Ici se rangeront vos programmes et ceux du catalogue libre, avec
            leur type, leur classe, leur coût et leurs versions.
          </p>
          <p>Ce module n’est pas encore en ligne.</p>
        </StatePanel>
      </PageBody>
    </>
  ),
});
