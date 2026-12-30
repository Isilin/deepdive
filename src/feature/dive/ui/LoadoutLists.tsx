import { useState } from 'react';

import { programAlerts } from '../model/dive.team';
import type { DiveProgram } from '../services/dive.api';
import styles from './Loadout.module.css';

import { formatClass } from '@/feature/program';
import { Announcement, Gauge, Note, SheetLink, Tag, TextButton } from '@/ui';
import { aimAt } from '@/utils/aim';
import { useLineFocus } from '@/utils/focus';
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

/** Said of a program that has just come there. */
const STATE = { embarque: 'embarqué', stocke: 'stocké' } as const;

interface LoadoutListsProps {
  programs: ReadonlyArray<DiveProgram>;
  /** null: unknown. */
  storage: number | null;
  cpu: number | null;
  /** What the program under the pointer would add: see ProgramPicker. */
  aimed?: number;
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
  aimed = 0,
  actions,
}: LoadoutListsProps) => {
  const [atFirst] = useState(
    () => new Set(programs.map(({ id, location }) => `${location} ${id}`)),
  );
  const lists = useLineFocus<HTMLDivElement>();
  /** What a stored program under the pointer would add. */
  const [back, setBack] = useState(0);
  /** The last one taken out, as it was. */
  const [removed, setRemoved] = useState<DiveProgram | null>(null);
  const isGone =
    removed !== null && !programs.some((program) => program.id === removed.id);
  /** The last one moved, and where to. */
  const [moved, setMoved] = useState<Pick<
    DiveProgram,
    'id' | 'location'
  > | null>(null);
  const arrived = programs.find(
    (program) =>
      program.id === moved?.id && program.location === moved.location,
  );
  return (
    <div className={styles.loadout} ref={lists} data-lines="">
      <div className={styles.capacity}>
        <Gauge
          label="Stockage"
          used={storageUsed(programs)}
          max={storage}
          aimed={aimed || back}
        />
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
            <div key={location} className={styles.location} data-lines="">
              <h3 data-title="" tabIndex={-1}>
                {title}
              </h3>
              {shown.length === 0 ? (
                <Note>{empty}</Note>
              ) : (
                <ul className={styles.programs}>
                  {shown.map((program) => (
                    <li
                      key={program.id}
                      data-new={
                        !atFirst.has(`${location} ${program.id}`) || undefined
                      }
                    >
                      <ProgramLine program={program} cpu={cpu} />
                      {actions ? (
                        <span className={styles.actions}>
                          <TextButton
                            data-act="move"
                            aria-label={`${move.label} ${program.name}`}
                            disabled={actions.isBusy?.(program)}
                            {...(move.to === 'embarque'
                              ? aimAt(program.class, setBack)
                              : undefined)}
                            onClick={() => {
                              setBack(0);
                              setMoved({ id: program.id, location: move.to });
                              actions.onMove(program, move.to);
                            }}
                          >
                            {move.label}
                          </TextButton>
                          <TextButton
                            data-act="remove"
                            aria-label={`Retirer ${program.name}`}
                            disabled={actions.isBusy?.(program)}
                            onClick={() => {
                              setMoved(null);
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
        <>
          <Announcement>
            {arrived
              ? `${arrived.name} est ${STATE[arrived.location]}.`
              : isGone
                ? `${removed.name} est retiré.`
                : null}
          </Announcement>
          {isGone ? (
            <p className={styles.removed}>
              {/* Already announced. */}
              <span aria-hidden="true">{removed.name} est retiré.</span>
              {/* Personal to someone else, they could not take it back. */}
              {removed.usable && removed.readable ? (
                <TextButton
                  data-act="undo"
                  aria-label={`Annuler le retrait ${withDe(removed.name)}`}
                  onClick={() => {
                    setRemoved(null);
                    actions.onRestore(removed);
                  }}
                >
                  Annuler
                </TextButton>
              ) : null}
            </p>
          ) : null}
        </>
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
