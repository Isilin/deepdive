import { useQuery } from '@tanstack/react-query';
import { createFileRoute } from '@tanstack/react-router';

import { useAuthUser } from '@/feature/auth';
import { DiverForm, diverQuery } from '@/feature/diver';
import { PageBody, PageHeader, QueryState } from '@/ui';

const OwnDiverPage = () => {
  const user = useAuthUser();
  const query = useQuery(diverQuery(user?.dreadcastId ?? ''));

  return (
    <>
      <PageHeader
        title="Ma fiche"
        subtitle="Tous les plongeurs inscrits peuvent la lire. Vous seul la modifiez."
      />
      <PageBody>
        <QueryState query={query} loading="Lecture de votre fiche…">
          {(diver) => <DiverForm diver={diver ?? undefined} />}
        </QueryState>
      </PageBody>
    </>
  );
};

export const Route = createFileRoute('/plongeurs/ma-fiche')({
  component: OwnDiverPage,
});
