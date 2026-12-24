import { createFileRoute, Link } from '@tanstack/react-router';

import { useAuthUser } from '@/feature/auth';
import { DivePage, diverName, isOperator, LoadoutEditor } from '@/feature/dive';
import { buttonClass, PageBody, PageHeader, StatePanel } from '@/ui';
import Routes from '@/utils/routes';

const LoadoutPage = () => {
  const { id, dreadcastId } = Route.useParams();
  const user = useAuthUser();
  const isOwn = user?.dreadcastId === dreadcastId;

  return (
    <DivePage id={id}>
      {(dive) => {
        const member = dive.members.find(
          (other) => other.dreadcastId === dreadcastId,
        );
        const back = (
          <Link
            to={Routes.dive}
            params={{ id }}
            className={buttonClass('primary')}
          >
            Retour à la plongée
          </Link>
        );
        const canLoad =
          member && !isOperator(member.roles) && (isOwn || dive.access.loadAll);
        return (
          <>
            <PageHeader
              title={
                !member || isOwn
                  ? 'Programmes à emporter'
                  : `Programmes de ${diverName(member)}`
              }
              subtitle={dive.name}
              actions={canLoad ? back : null}
            />
            <PageBody>
              {canLoad ? (
                <LoadoutEditor dive={dive} member={member} isOwn={isOwn} />
              ) : (
                <StatePanel title="Rien à charger ici" actions={back}>
                  <p>
                    Seuls le plongeur et l’opérateur choisissent un chargement,
                    et l’opérateur n’embarque rien pour lui-même.
                  </p>
                </StatePanel>
              )}
            </PageBody>
          </>
        );
      }}
    </DivePage>
  );
};

export const Route = createFileRoute('/plongees/$id/chargement/$dreadcastId')({
  component: LoadoutPage,
});
