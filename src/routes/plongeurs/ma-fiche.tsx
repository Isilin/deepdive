import { createFileRoute, Link } from '@tanstack/react-router';

import { useAuthUser } from '@/feature/auth';
import { TrustList } from '@/feature/invitation';
import { DiverEditor } from '@/feature/profile';
import { buttonClass, PageBody, PageHeader } from '@/ui';
import Routes from '@/utils/routes';

const OwnDiverPage = () => {
  const user = useAuthUser();
  const { plongee } = Route.useSearch();
  return (
    <>
      <PageHeader
        title="Ma fiche"
        subtitle="Les plongeurs inscrits lisent votre poste favori et vos UBA. L’opérateur d’une plongée que vous avez acceptée lit aussi vos profils, et peut corriger la fiche jusqu’à la clôture."
        actions={
          plongee ? (
            <Link
              to={Routes.dive}
              params={{ id: plongee }}
              className={buttonClass('secondary')}
            >
              Retour à la plongée
            </Link>
          ) : null
        }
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
  // The dive one came from, to go back to it.
  validateSearch: (search: Record<string, unknown>): { plongee?: string } => ({
    plongee: typeof search.plongee === 'string' ? search.plongee : undefined,
  }),
  component: OwnDiverPage,
});
