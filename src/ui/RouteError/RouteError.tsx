import { useRouter, type ErrorComponentProps } from '@tanstack/react-router';

import { Button } from '../Button';
import { PageBody, PageHeader } from '../PageHeader';
import { StatePanel } from '../StatePanel';

/** A page that failed: the menu stays, and the page can be tried again. */
export const RouteError = ({ error, reset }: ErrorComponentProps) => {
  const router = useRouter();
  return (
    <>
      <PageHeader title="Page en erreur" />
      <PageBody>
        <StatePanel
          title="Cette page a décroché"
          role="alert"
          actions={
            <Button
              variant="primary"
              onClick={() => {
                reset();
                void router.invalidate();
              }}
            >
              Réessayer
            </Button>
          }
        >
          <p>Le reste de l’outil fonctionne : réessayez, ou changez de page.</p>
          {error instanceof Error ? (
            <p>Détail technique : {error.message}</p>
          ) : null}
        </StatePanel>
      </PageBody>
    </>
  );
};
