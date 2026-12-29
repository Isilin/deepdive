import { formatPlaces } from '../model/dive.team';
import type { DiveDetail } from '../services/dive.api';
import styles from './FormerTeam.module.css';

/** Who comes back from a former dive, and with what. */
export const FormerTeam = ({ dive }: { dive: DiveDetail }) => (
  <section className={styles.team} aria-label="Équipe reprise">
    <h3>Équipe reprise</h3>
    <ul>
      {dive.members.map(({ dreadcastId, name, roles }) => (
        <li key={dreadcastId}>
          <b>{name}</b>
          <span>{formatPlaces(roles) || 'Sans poste'}</span>
        </li>
      ))}
    </ul>
    <p>
      Chacun retrouve son poste et les programmes emportés dans «&nbsp;
      {dive.name}&nbsp;». Ceux dont il faut l’accord reçoivent d’abord une
      invitation. Vous pourrez tout ajuster ensuite.
    </p>
  </section>
);
