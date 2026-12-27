import { createFileRoute } from '@tanstack/react-router';

import { useAuthUser } from '@/feature/auth';
import { TrustList } from '@/feature/invitation';
import { DiverEditor } from '@/feature/profile';
import { PageBody, PageHeader } from '@/ui';

const OwnDiverPage = () => {
  const user = useAuthUser();
  return (
    <>
      <PageHeader
        title="Ma fiche"
        subtitle="Les plongeurs inscrits lisent votre poste favori et vos UBA. L’opérateur d’une plongée que vous avez acceptée lit aussi vos profils, et peut corriger la fiche jusqu’à la clôture."
      />
      <PageBody>
        <DiverEditor dreadcastId={user?.dreadcastId ?? ''} isOwn>
          <TrustList />
        </DiverEditor>
      </PageBody>
    </>
  );
};

export const Route = createFileRoute('/plongeurs/ma-fiche')({
  component: OwnDiverPage,
});
