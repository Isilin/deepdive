import { Link } from '@tanstack/react-router';

import { capacityOf, programAlerts } from '../model/dive.team';
import {
  useChangeDive,
  type DiveMember,
  type DiveProgram,
} from '../services/dive.api';
import styles from './Loadout.module.css';

import { formatClass } from '@/feature/program';
import { Gauge, Tag, TextButton } from '@/ui';
import Routes from '@/utils/routes';
import type { ProgramLocation } from '@server/feature/dive/dive.rules';

const LISTS: ReadonlyArray<{
  location: ProgramLocation;
  title: string;
  empty: string;
  /** Moves a program to the other list. */
  move: { to: ProgramLocation; label: string };
}> = [
  {
    location: 'embarque',
    title: 'Embarqués',
    empty: 'Implant vide.',
    move: { to: 'stocke', label: 'Stocker' },
  },
  {
    location: 'stocke',
    title: 'Stockés',
    empty: 'Rien en réserve.',
    move: { to: 'embarque', label: 'Embarquer' },
  },
];

interface LoadoutProps {
  diveId: string;
  member: DiveMember;
  canLoad: boolean;
}

/** What a diver takes along: the implant with its storage, and the rest. */
export const Loadout = ({ diveId, member, canLoad }: LoadoutProps) => {
  const change = useChangeDive(diveId);
  const { used, storage, cpu } = capacityOf(member);
  const { dreadcastId, programs } = member;
  const isBusy = ({ id }: DiveProgram) =>
    change.isPending &&
    'programId' in change.variables &&
    change.variables.programId === id;

  return (
    <div className={styles.loadout}>
      <div className={styles.capacity}>
        <Gauge label="Stockage" used={used} max={storage} />
        <p className={styles.cpu}>
          CPU <b>{cpu ?? 'inconnu'}</b>
        </p>
      </div>
      <div className={styles.lists}>
        {LISTS.map(({ location, title, empty, move }) => {
          const shown = programs.filter(
            (program) => program.location === location,
          );
          return (
            <div key={location} className={styles.location}>
              <h3>{title}</h3>
              {shown.length === 0 ? (
                <p className={styles.empty}>{empty}</p>
              ) : (
                <ul className={styles.programs}>
                  {shown.map((program) => (
                    <li key={program.id}>
                      <ProgramLine program={program} cpu={cpu} />
                      {canLoad ? (
                        <span className={styles.actions}>
                          <TextButton
                            aria-label={`${move.label} ${program.name}`}
                            disabled={isBusy(program)}
                            onClick={() =>
                              change.mutate({
                                action: 'load',
                                dreadcastId,
                                programId: program.id,
                                location: move.to,
                              })
                            }
                          >
                            {move.label}
                          </TextButton>
                          <TextButton
                            aria-label={`Retirer ${program.name}`}
                            disabled={isBusy(program)}
                            onClick={() =>
                              change.mutate({
                                action: 'unload',
                                dreadcastId,
                                programId: program.id,
                              })
                            }
                          >
                            Retirer
                          </TextButton>
                        </span>
                      ) : null}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          );
        })}
      </div>
      {change.error ? (
        <p className={styles.error} role="alert">
          {change.error.message}
        </p>
      ) : null}
    </div>
  );
};

const ProgramLine = ({
  program,
  cpu,
}: {
  program: DiveProgram;
  cpu: number | null;
}) => (
  <span className={styles.program}>
    <span className={styles.name}>
      {program.readable ? (
        <Link to={Routes.program} params={{ id: program.id }}>
          {program.name}
        </Link>
      ) : (
        <b>{program.name}</b>
      )}
      {programAlerts(program, cpu).map((alert) => (
        <Tag key={alert} tone="warning">
          {alert}
        </Tag>
      ))}
    </span>
    <span className={styles.kind}>
      {program.type}, classe {formatClass(program)}
      {program.classMin === null ? '' : `, coûte ${program.class}`}
    </span>
  </span>
);
