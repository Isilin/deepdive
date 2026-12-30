import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import type { ReactNode } from 'react';

import { ProfileList } from './ProfileList';

import { DiverChanges, DiverForm, diverQuery } from '@/feature/diver';
import { buttonClass, Columns, QueryState, StatePanel } from '@/ui';
import Routes from '@/utils/routes';

interface DiverEditorProps {
  dreadcastId: string;
  isOwn: boolean;
  /** Where to go once the sheet is saved. */
  next?: ReactNode;
  /** Under the profiles. */
  children?: ReactNode;
}

/** A sheet and its profiles, for those who may change them. */
export const DiverEditor = ({
  dreadcastId,
  isOwn,
  next,
  children,
}: DiverEditorProps) => {
  const query = useQuery(diverQuery(dreadcastId));
  return (
    <QueryState query={query} loading="Lecture de la fiche…">
      {(sheet) =>
        sheet?.access.edit ? (
          <Columns aside={<DiverChanges changes={sheet.changes} />}>
            <DiverForm sheet={sheet} isOwn={isOwn} next={next} />
            {sheet.diver ? (
              <ProfileList
                dreadcastId={dreadcastId}
                diver={sheet.diver}
                profiles={sheet.profiles}
              />
            ) : null}
            {children}
          </Columns>
        ) : (
          <NotYours />
        )
      }
    </QueryState>
  );
};

export const NotYours = () => (
  <StatePanel
    title="Lecture seule"
    actions={
      <Link to={Routes.divers} className={buttonClass('primary')}>
        Voir les plongeurs
      </Link>
    }
  >
    <p>
      Une fiche se modifie par son plongeur, et par l’opérateur d’une plongée
      qu’il a acceptée, jusqu’à la clôture.
    </p>
  </StatePanel>
);
