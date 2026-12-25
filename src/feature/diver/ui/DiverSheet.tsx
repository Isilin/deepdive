import type { ReactNode } from 'react';

import type { Diver } from '../services/diver.api';
import styles from './Diver.module.css';

import { Avatar, Columns, Facts, Panel, Tag } from '@/ui';
import {
  DIVE_ROLE_LABELS,
  diverCpu,
  diverStorage,
} from '@server/feature/diver/diver.rules';

const classes = (count: number) =>
  `${count} ${count > 1 ? 'classes' : 'classe'}`;

/** What everyone reads about a diver; `programs` beside it. */
export const DiverSheet = ({
  diver,
  programs,
}: {
  diver: Diver;
  programs: ReactNode;
}) => (
  <Columns
    asideFirst
    aside={
      <>
        <Panel title="Profil">
          <div className={styles.portrait}>
            <Avatar name={diver.persona} url={diver.avatarUrl} size="lg" />
            {diver.specialties.length > 0 ? (
              <ul className={styles.roles} aria-label="Spécialités">
                {diver.specialties.map((role) => (
                  <li key={role}>
                    <Tag>{DIVE_ROLE_LABELS[role]}</Tag>
                  </li>
                ))}
              </ul>
            ) : (
              <p className={styles.muted}>Aucune spécialité déclarée.</p>
            )}
          </div>
        </Panel>
        <Panel title="Capacités">
          <Facts
            items={[
              { label: 'Stockage', value: classes(diverStorage(diver)) },
              { label: 'CPU', value: classes(diverCpu(diver)) },
              { label: 'UBA naturels', value: diver.naturalUba },
              { label: 'Bonus d’équipement', value: `+${diver.equipmentUba}` },
            ]}
          />
        </Panel>
      </>
    }
  >
    {programs}
  </Columns>
);
