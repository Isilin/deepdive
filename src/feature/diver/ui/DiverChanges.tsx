import type { DiverSheet } from '../services/diver.api';
import styles from './Diver.module.css';

import { Panel } from '@/ui';

const DATE = new Intl.DateTimeFormat('fr-FR', {
  dateStyle: 'long',
  timeStyle: 'short',
});

const LABELS: Record<
  DiverSheet['changes'][number]['kind'],
  (profile: string) => string
> = {
  fiche: () => 'a modifié la fiche',
  profil_ajoute: (profile) => `a ajouté le profil « ${profile} »`,
  profil: (profile) => `a modifié le profil « ${profile} »`,
  profil_retire: (profile) => `a supprimé le profil « ${profile} »`,
};

/** Who changed the sheet, and when. */
export const DiverChanges = ({ changes }: { changes: DiverSheet['changes'] }) =>
  changes.length === 0 ? null : (
    <Panel title="Dernières modifications">
      <ul className={styles.changes}>
        {changes.map(({ at, kind, editorName, profileName }) => (
          <li key={at}>
            <b>{editorName}</b> {LABELS[kind](profileName ?? '')}
            <time dateTime={at}>{DATE.format(new Date(at))}</time>
          </li>
        ))}
      </ul>
    </Panel>
  );
