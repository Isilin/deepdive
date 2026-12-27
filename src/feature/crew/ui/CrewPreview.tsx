import type { Crew } from '../services/crew.api';
import styles from './Crew.module.css';

import { Tag } from '@/ui';
import { DIVE_ROLE_LABELS } from '@server/feature/diver/diver.rules';

const NOBODY: ReadonlyArray<string> = [];

/** What a member said to the team, unless they said yes. */
export const CrewAnswer = ({ status }: { status: 'pending' | 'declined' }) =>
  status === 'pending' ? (
    <Tag>En attente</Tag>
  ) : (
    <Tag tone="danger">A refusé</Tag>
  );

/** Who a team is made of. */
export const CrewPreview = ({
  crew,
  present = NOBODY,
}: {
  crew: Crew;
  /** Those already in the dive. */
  present?: ReadonlyArray<string>;
}) => (
  <ul className={styles.preview} aria-label={`Équipe ${crew.name}`}>
    {crew.members.map(({ dreadcastId, name, roles, status }) => (
      <li key={dreadcastId}>
        <span className={styles.person}>{name}</span>
        <span className={styles.places}>
          {roles.map((role) => DIVE_ROLE_LABELS[role]).join(', ') ||
            'Sans poste'}
        </span>
        {status === 'accepted' ? null : <CrewAnswer status={status} />}
        {present.includes(dreadcastId) ? <Tag>Déjà dans l’équipe</Tag> : null}
      </li>
    ))}
  </ul>
);
