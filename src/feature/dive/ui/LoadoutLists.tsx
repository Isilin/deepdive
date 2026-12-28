import { useState } from 'react';

import { programAlerts } from '../model/dive.team';
import type { DiveProgram } from '../services/dive.api';
import styles from './Loadout.module.css';

import { formatClass } from '@/feature/program';
import { Gauge, SheetLink, Tag, TextButton } from '@/ui';
import { withDe } from '@/utils/text';
import {
  storageUsed,
  type ProgramLocation,
} from '@server/feature/dive/dive.rules';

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

interface LoadoutListsProps {
  programs: ReadonlyArray<DiveProgram>;
  /** null: unknown. */
  storage: number | null;
  cpu: number | null;
  /** Absent: read only. */
  actions?: {
    isBusy?: (program: DiveProgram) => boolean;
    onMove: (program: DiveProgram, location: ProgramLocation) => void;
    onRemove: (program: DiveProgram) => void;
    /** Back where it was: a slip is undone at once. */
    onRestore: (program: DiveProgram) => void;
  };
}

/** The implant with its storage, and what is beside it. */
export const LoadoutLists = ({
  programs,
  storage,
  cpu,
  actions,
}: LoadoutListsProps) => {
  /** The last one taken out, as it was. */
  const [removed, setRemoved] = useState<DiveProgram | null>(null);
  const isGone =
    removed !== null && !programs.some(({ id }) => id === removed.id);
  return (
    <div className={styles.loadout}>
      <div className={styles.capacity}>
        <Gauge label="Stockage" used={storageUsed(programs)} max={storage} />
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
                      {actions ? (
                        <span className={styles.actions}>
                          <TextButton
                            aria-label={`${move.label} ${program.name}`}
                            disabled={actions.isBusy?.(program)}
                            onClick={() => actions.onMove(program, move.to)}
                          >
                            {move.label}
                          </TextButton>
                          <TextButton
                            aria-label={`Retirer ${program.name}`}
                            disabled={actions.isBusy?.(program)}
                            onClick={() => {
                              setRemoved(program);
                              actions.onRemove(program);
                            }}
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
      {actions ? (
        <output className={styles.removed}>
          {isGone ? (
            <>
              <span>{removed.name} est retiré.</span>
              {/* Personal to someone else, they could not take it back. */}
              {removed.usable && removed.readable ? (
                <TextButton
                  aria-label={`Annuler le retrait ${withDe(removed.name)}`}
                  onClick={() => {
                    setRemoved(null);
                    actions.onRestore(removed);
                  }}
                >
                  Annuler
                </TextButton>
              ) : null}
            </>
          ) : null}
        </output>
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
        <SheetLink program={program.id}>{program.name}</SheetLink>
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
