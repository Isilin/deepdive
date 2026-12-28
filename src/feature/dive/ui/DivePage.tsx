import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import type { ReactNode } from 'react';

import { diveQuery, type DiveDetail } from '../services/dive.api';

import {
  buttonClass,
  PageBody,
  PageHeader,
  QueryState,
  StatePanel,
} from '@/ui';
import Routes from '@/utils/routes';

interface DivePageProps {
  id: string;
  /** The page changes the dive: those who run it only. */
  managersOnly?: boolean;
  /** What to show instead when the dive may be one they are asked to join. */
  otherwise?: (notFound: ReactNode) => ReactNode;
  children: (dive: DiveDetail) => ReactNode;
}

/** Reads the dive of a page, or says why it does not open. */
export const DivePage = ({
  id,
  managersOnly = false,
  otherwise = (notFound) => notFound,
  children,
}: DivePageProps) => {
  const query = useQuery(diveQuery(id));
  if (query.data && (query.data.access.manage || !managersOnly)) {
    return children(query.data);
  }
  return (
    <>
      <PageHeader title={query.data?.name ?? 'Plongée'} />
      <PageBody>
        <QueryState query={query} loading="Lecture de la plongée…">
          {(dive) =>
            dive ? (
              <StatePanel
                title="Lecture seule"
                actions={
                  <Link
                    to={Routes.dive}
                    params={{ id }}
                    className={buttonClass('primary')}
                  >
                    Retour à la plongée
                  </Link>
                }
              >
                <p>
                  Seuls le créateur, le chef et l’opérateur organisent cette
                  plongée.
                </p>
              </StatePanel>
            ) : (
              otherwise(
                <StatePanel
                  title="Plongée introuvable"
                  actions={
                    <Link to={Routes.dives} className={buttonClass('primary')}>
                      Retour aux plongées
                    </Link>
                  }
                >
                  <p>
                    Elle a été supprimée, ou vous ne faites pas partie de
                    l’équipe ni des observateurs. Une invitation a pu expirer :
                    demandez-en une autre.
                  </p>
                </StatePanel>,
              )
            )
          }
        </QueryState>
      </PageBody>
    </>
  );
};
