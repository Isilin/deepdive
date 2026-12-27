import { Dialog } from '@base-ui/react/dialog';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';

import { shownName } from '../model/live.format';
import { useLiveAction } from '../services/live.api';
import styles from './LoadoutDialog.module.css';

import { ProgramPicker, usableProgramsQuery } from '@/feature/dive';
import { formatClass, type ProgramSummary } from '@/feature/program';
import { Gauge, Modal, TextButton } from '@/ui';
import { withDe } from '@/utils/text';
import {
  storageUsed,
  type ProgramLocation,
} from '@server/feature/dive/dive.rules';
import type { LiveMember, LiveProgram } from '@server/feature/live/live.schema';

const LISTS: ReadonlyArray<{
  location: ProgramLocation;
  title: string;
  empty: string;
}> = [
  { location: 'embarque', title: 'Embarqués', empty: 'Implant vide.' },
  { location: 'stocke', title: 'Stockés', empty: 'Rien en réserve.' },
];

const toLive = (
  program: ProgramSummary,
  location: ProgramLocation,
): LiveProgram => ({
  id: program.id,
  location,
  activeCpu: null,
  name: program.name,
  type: program.type,
  versionLabel: program.versionLabel,
  class: program.class,
  classMin: program.classMin,
  classMax: program.classMax,
  variableCpu: program.variableCpu,
  scope: program.scope,
  validated: program.validated,
});

interface LoadoutDialogProps {
  diveId: string;
  member: LiveMember;
  isOwn: boolean;
  /** The operator: the implant too, not only what is beside it. */
  isOperator: boolean;
  isLost: boolean;
}

/** A program forgotten, or too many: the dive goes on. */
export const LoadoutDialog = (props: LoadoutDialogProps) => {
  const { member, isOwn, isLost } = props;
  const [isOpen, setIsOpen] = useState(false);
  return (
    <>
      <TextButton
        className={styles.open}
        disabled={isLost}
        aria-label={
          isOwn
            ? undefined
            : `Corriger le chargement ${withDe(shownName(member))}`
        }
        onClick={() => setIsOpen(true)}
      >
        {isOwn ? 'Corriger mon chargement' : 'Corriger le chargement'}
      </TextButton>
      <Dialog.Root open={isOpen} onOpenChange={setIsOpen}>
        <Modal>
          <Modal.Header>
            <Modal.Title>
              {isOwn
                ? 'Mon chargement'
                : `Chargement ${withDe(shownName(member))}`}
            </Modal.Title>
          </Modal.Header>
          <Modal.Content>
            <Correction {...props} />
          </Modal.Content>
        </Modal>
      </Dialog.Root>
    </>
  );
};

const Correction = ({
  diveId,
  member,
  isOwn,
  isOperator,
  isLost,
}: LoadoutDialogProps) => {
  const { act, error } = useLiveAction(diveId);
  const { dreadcastId, programs, storage } = member;
  const usable = useQuery(usableProgramsQuery(diveId, dreadcastId));
  const canTouch = (location: ProgramLocation) =>
    isOperator || location === 'stocke';

  return (
    <div className={styles.correction}>
      <Gauge label="Stockage" used={storageUsed(programs)} max={storage} />
      <div className={styles.lists}>
        {LISTS.map(({ location, title, empty }) => {
          const shown = programs.filter(
            (program) => program.location === location,
          );
          return (
            <section key={location} aria-label={title}>
              <h3>{title}</h3>
              {shown.length === 0 ? (
                <p className={styles.muted}>{empty}</p>
              ) : (
                <ul>
                  {shown.map((program) => (
                    <li key={program.id}>
                      <span className={styles.name}>
                        {program.name}{' '}
                        <span className={styles.muted}>
                          {formatClass(program)}
                        </span>
                      </span>
                      {canTouch(location) ? (
                        <TextButton
                          aria-label={`Retirer ${program.name}`}
                          disabled={isLost}
                          onClick={() =>
                            act({
                              action: 'unload',
                              dreadcastId,
                              programId: program.id,
                            })
                          }
                        >
                          Retirer
                        </TextButton>
                      ) : null}
                    </li>
                  ))}
                </ul>
              )}
            </section>
          );
        })}
      </div>
      <h3>Ajouter un programme</h3>
      <ProgramPicker
        usable={usable}
        isOwn={isOwn}
        loaded={new Map(programs.map(({ id, location }) => [id, location]))}
        places={isOperator ? undefined : ['stocke']}
        isBusy={() => isLost}
        onLoad={(program, location) =>
          act({
            action: 'load',
            dreadcastId,
            program: toLive(program, location),
          })
        }
      >
        {isOperator ? null : (
          <p className={styles.muted}>
            En plongée, vous ajoutez à vos stockés ; l’opérateur les embarque.
          </p>
        )}
        {error ? (
          <p className={styles.error} role="alert">
            {error}
          </p>
        ) : null}
      </ProgramPicker>
    </div>
  );
};
