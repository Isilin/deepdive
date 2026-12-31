import { useQuery } from '@tanstack/react-query';
import { Link } from '@tanstack/react-router';
import { useState } from 'react';

import {
  formatDiveDate,
  formatHour,
  groupDives,
  type DiveColumn,
  type DiveSort,
} from '../model/dive.format';
import { managesDive } from '../model/dive.team';
import { divesQuery, type DiveSummary } from '../services/dive.api';
import styles from './DiveList.module.css';
import { OutcomeTag } from './Outcome';

import { useAuthUser } from '@/feature/auth';
import { useLacksSheet } from '@/feature/diver';
import {
  buttonClass,
  ListPanel,
  QueryState,
  rowClass,
  SortHead,
  SortMenu,
  StatePanel,
} from '@/ui';
import { useGlide } from '@/utils/glide';
import Routes from '@/utils/routes';
import { DIVE_ROLE_LABELS } from '@server/feature/diver/diver.rules';

const COLUMNS: ReadonlyArray<{ key: DiveColumn; label: string }> = [
  { key: 'nom', label: 'Nom' },
  { key: 'date', label: 'Date' },
  { key: 'equipe', label: 'Équipe' },
  { key: 'poste', label: 'Votre poste' },
];

interface DiveListProps {
  /** Inside each group; none for the most urgent first. */
  sort?: DiveSort;
  onSort: (sort: DiveSort | undefined) => void;
  /** Those of the others too, for who may read them. */
  all?: boolean;
}

export const DiveList = ({ all = false, sort, onSort }: DiveListProps) => {
  const user = useAuthUser();
  const query = useQuery(divesQuery);
  const [now] = useState(() => Date.now());
  const lacksSheet = useLacksSheet();
  const groups = useGlide<HTMLDivElement>(sort);

  return (
    <QueryState query={query} loading="Lecture des plongées…">
      {(known) => {
        const dives = all ? known : known.filter(({ isOwn }) => isOwn);
        return dives.length === 0 && lacksSheet ? (
          <StatePanel
            title="Commencez par votre fiche"
            actions={
              <Link to={Routes.ownDiver} className={buttonClass('primary')}>
                Créer ma fiche
              </Link>
            }
          >
            <p>
              Vos UBA disent combien de programmes vous pouvez embarquer. Les
              plongées où l’on vous invite s’afficheront ici.
            </p>
          </StatePanel>
        ) : dives.length === 0 ? (
          <StatePanel title="Aucune plongée au journal">
            <p>
              Fixez une date, réunissez l’équipe, répartissez les postes et les
              programmes. Les plongées où l’on vous invite s’affichent ici
              aussi.
            </p>
          </StatePanel>
        ) : (
          <div className={styles.groups} ref={groups}>
            <SortHead
              columns={COLUMNS}
              sort={sort}
              onSort={onSort}
              className={styles.head}
            />
            <SortMenu
              columns={COLUMNS}
              sort={sort}
              onSort={onSort}
              unsorted="Urgence"
              className={styles.sort}
            />
            {groupDives(dives, now, {
              sort,
              own: user?.dreadcastId,
            }).map((group) => (
              <section key={group.title}>
                <h2>{group.title}</h2>
                <ListPanel>
                  {group.dives.map((dive) => (
                    <DiveRow key={dive.id} dive={dive} />
                  ))}
                </ListPanel>
              </section>
            ))}
          </div>
        );
      }}
    </QueryState>
  );
};

const isLive = ({ startedAt, endedAt }: DiveSummary) =>
  Boolean(startedAt) && !endedAt;

const whenOf = ({ startedAt, endedAt, scheduledAt }: DiveSummary) => {
  if (startedAt && !endedAt) {
    return `Lancée à ${formatHour(startedAt)}`;
  }
  const at = startedAt ?? scheduledAt;
  return at && formatDiveDate(at);
};

const DiveRow = ({ dive }: { dive: DiveSummary }) => {
  const user = useAuthUser();
  const own = dive.members.find(
    ({ dreadcastId }) => dreadcastId === user?.dreadcastId,
  );
  // For those who can say it: the report still waits.
  const lacksOutcome =
    dive.endedAt !== null &&
    dive.outcome === null &&
    (dive.isCreator || (own !== undefined && managesDive(own.roles)));
  return (
    <li data-live={isLive(dive) || undefined}>
      <Link
        to={Routes.dive}
        params={{ id: dive.id }}
        className={`${rowClass} ${styles.row}`}
      >
        <span className={styles.identity}>
          <span className={styles.title}>
            <span className={styles.name} data-subject="">
              {dive.name}
            </span>
            {dive.outcome || lacksOutcome ? (
              <OutcomeTag outcome={dive.outcome} />
            ) : null}
          </span>
          <span className={styles.objective}>{dive.objective}</span>
        </span>
        <span className={styles.date}>{whenOf(dive)}</span>
        <span className={styles.team}>
          {dive.members.map(({ name }) => name).join(', ') || 'Équipe à réunir'}
        </span>
        <span className={styles.own}>
          {own
            ? own.roles.map((role) => DIVE_ROLE_LABELS[role]).join(', ') ||
              'Sans poste'
            : dive.isObserved
              ? 'Observateur'
              : 'Hors de l’équipe'}
        </span>
      </Link>
    </li>
  );
};
