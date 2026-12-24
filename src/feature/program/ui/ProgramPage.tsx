import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import type { ReactNode } from 'react';

import { programQuery, type ProgramDetail } from '../services/program.api';

import {
  buttonClass,
  PageBody,
  PageHeader,
  QueryState,
  StatePanel,
} from '@/ui';
import Routes from '@/utils/routes';

interface ProgramPageProps {
  id: string;
  /** The page changes the program: its editors only. */
  editorsOnly?: boolean;
  children: (program: ProgramDetail) => ReactNode;
}

const BackToPrograms = () => (
  <Link to={Routes.programs} className={buttonClass('primary')}>
    Retour aux programmes
  </Link>
);

/** Reads the program of a page, or says why it does not open. */
export const ProgramPage = ({
  id,
  editorsOnly = false,
  children,
}: ProgramPageProps) => {
  const query = useQuery(programQuery(id));
  if (query.data && (query.data.canEdit || !editorsOnly)) {
    return children(query.data);
  }
  return (
    <>
      <PageHeader title={query.data?.name ?? 'Programme'} />
      <PageBody>
        <QueryState query={query} loading="Lecture du programme…">
          {(program) =>
            program ? (
              <StatePanel title="Lecture seule" actions={<BackToPrograms />}>
                <p>Seuls ses auteurs peuvent modifier ce programme.</p>
              </StatePanel>
            ) : (
              <StatePanel
                title="Programme introuvable"
                actions={<BackToPrograms />}
              >
                <p>
                  Il a été supprimé, ou il est personnel et son auteur ne vous
                  l’a pas donné.
                </p>
              </StatePanel>
            )
          }
        </QueryState>
      </PageBody>
    </>
  );
};
