import { Dialog } from '@base-ui/react/dialog';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';

import { shownName } from '../model/live.format';
import { useLiveAction } from '../services/live.api';
import styles from './LoadoutDialog.module.css';
import { LostNote } from './LostNote';

import { ProgramPicker, usableProgramsQuery } from '@/feature/dive';
import { formatClass, type ProgramSummary } from '@/feature/program';
import {
  Announcement,
  ErrorText,
  Gauge,
  Modal,
  Note,
  Tag,
  TextButton,
} from '@/ui';
import { useLineFocus } from '@/utils/focus';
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
  // It was in the catalogue they see.
  readable: true,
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

/** What the press does to a program that runs. */
const removalLabel = ({ activeCpu }: LiveProgram) =>
  activeCpu === null ? 'Retirer' : 'Couper et retirer';

const Correction = ({
  diveId,
  member,
  isOwn,
  isOperator,
  isLost,
}: LoadoutDialogProps) => {
  const { act, error } = useLiveAction(diveId);
  const lists = useLineFocus<HTMLDivElement>();
  const { dreadcastId, programs, storage } = member;
  const usable = useQuery(usableProgramsQuery(diveId, dreadcastId));
  const canTouch = (location: ProgramLocation) =>
    isOperator || location === 'stocke';
  /** The last one taken out, as it was: a slip is undone at once. */
  const [removed, setRemoved] = useState<LiveProgram | null>(null);
  const [aimed, setAimed] = useState(0);
  const isGone =
    removed !== null && !programs.some(({ id }) => id === removed.id);
  const said =
    removed &&
    `${removed.name} est retiré${removed.activeCpu === null ? '' : ' et coupé'}.`;

  const remove = (program: LiveProgram) => {
    setRemoved(program);
    act({ action: 'unload', dreadcastId, programId: program.id });
  };
  const putBack = (program: LiveProgram) => {
    setRemoved(null);
    act({
      action: 'load',
      dreadcastId,
      program: { ...program, activeCpu: null },
    });
    if (program.activeCpu !== null) {
      act({
        action: 'activation',
        dreadcastId,
        programId: program.id,
        cpu: program.activeCpu,
      });
    }
  };

  return (
    <div className={styles.correction} ref={lists} data-lines="">
      <LostNote isLost={isLost} />
      <Gauge
        label="Stockage"
        used={storageUsed(programs)}
        max={storage}
        aimed={aimed}
      />
      <div className={styles.lists}>
        {LISTS.map(({ location, title, empty }) => {
          const shown = programs.filter(
            (program) => program.location === location,
          );
          return (
            <section key={location} aria-label={title} data-lines="">
              <h3 data-title="" tabIndex={-1}>
                {title}
              </h3>
              {shown.length === 0 ? (
                <Note>{empty}</Note>
              ) : (
                <ul>
                  {shown.map((program) => (
                    <li key={program.id}>
                      <span className={styles.name}>
                        {program.name}{' '}
                        <span className={styles.kind}>
                          {formatClass(program)}
                        </span>
                        {program.activeCpu === null ? null : (
                          <>
                            {' '}
                            <Tag>Actif</Tag>
                          </>
                        )}
                        {canTouch(location) && !program.readable ? (
                          <span className={styles.warning}>
                            Retiré, vous ne pourriez pas le remettre.
                          </span>
                        ) : null}
                      </span>
                      {canTouch(location) ? (
                        <TextButton
                          data-act="remove"
                          aria-label={`${removalLabel(program)} ${program.name}`}
                          disabled={isLost}
                          onClick={() => {
                            remove(program);
                          }}
                        >
                          {removalLabel(program)}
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
      <Announcement>{isGone ? said : null}</Announcement>
      {isGone ? (
        <p className={styles.removed}>
          {/* Already announced. */}
          <span aria-hidden="true">{said}</span>
          {removed.readable ? (
            <TextButton
              data-act="undo"
              aria-label={`Annuler le retrait ${withDe(removed.name)}`}
              disabled={isLost}
              onClick={() => {
                putBack(removed);
              }}
            >
              Annuler
            </TextButton>
          ) : null}
        </p>
      ) : null}
      <h3>Ajouter un programme</h3>
      <ProgramPicker
        usable={usable}
        isOwn={isOwn}
        // Beside the implant, nothing takes room.
        room={
          isOperator && storage !== null
            ? storage - storageUsed(programs)
            : null
        }
        loaded={new Map(programs.map(({ id, location }) => [id, location]))}
        places={isOperator ? undefined : ['stocke']}
        // A sheet would open under this dialog.
        hasSheets={false}
        isBusy={() => isLost}
        onAim={setAimed}
        canMove={false}
        canRemove={canTouch}
        removalLabel={(programId) => {
          const program = programs.find(({ id }) => id === programId);
          return program ? removalLabel(program) : 'Retirer';
        }}
        onRemove={(programId) => {
          const program = programs.find(({ id }) => id === programId);
          if (program) {
            remove(program);
          }
        }}
        onLoad={(program, location) =>
          act({
            action: 'load',
            dreadcastId,
            program: toLive(program, location),
          })
        }
      >
        {isOperator ? null : (
          <Note>
            En plongée, vous ajoutez à vos stockés ; l’opérateur les embarque.
          </Note>
        )}
        <ErrorText>{error}</ErrorText>
      </ProgramPicker>
    </div>
  );
};
