import { useQuery } from '@tanstack/react-query';
import { createFileRoute } from '@tanstack/react-router';

import { useAuthUser } from '@/feature/auth';
import { DiverForm, diverQuery } from '@/feature/diver';
import { TrustList } from '@/feature/invitation';
import { Columns, PageBody, PageHeader, QueryState, Stack } from '@/ui';

const OwnDiverPage = () => {
  const user = useAuthUser();
  const query = useQuery(diverQuery(user?.dreadcastId ?? ''));

  return (
    <>
      <PageHeader
        title="Ma fiche"
        subtitle="Les plongeurs inscrits la lisent, sauf votre persona. Vous seul la modifiez."
      />
      <PageBody>
        <Stack>
          <QueryState query={query} loading="Lecture de votre fiche…">
            {(diver) => <DiverForm diver={diver ?? undefined} />}
          </QueryState>
          <Columns aside={null}>
            <TrustList />
          </Columns>
        </Stack>
      </PageBody>
    </>
  );
};

export const Route = createFileRoute('/plongeurs/ma-fiche')({
  component: OwnDiverPage,
});
