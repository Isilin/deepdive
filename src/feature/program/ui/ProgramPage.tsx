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
  children: (program: ProgramDetail) => ReactNode;
}

const BackToPrograms = () => (
  <Link to={Routes.programs} className={buttonClass('primary')}>
    Retour aux programmes
  </Link>
);

export const ProgramMissing = () => (
  <StatePanel title="Programme introuvable" actions={<BackToPrograms />}>
    <p>
      Il a été supprimé, ou il est personnel et son auteur ne vous l’a pas
      donné.
    </p>
  </StatePanel>
);

/** Reads the program that a page changes, or says why it does not open. */
export const ProgramPage = ({ id, children }: ProgramPageProps) => {
  const query = useQuery(programQuery(id));
  if (query.data?.canEdit) {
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
              <ProgramMissing />
            )
          }
        </QueryState>
      </PageBody>
    </>
  );
};
