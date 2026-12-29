import { Dialog } from '@base-ui/react/dialog';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';

import styles from './TeamDialog.module.css';

import { useAuthUser } from '@/feature/auth';
import {
  diveQuery,
  Guests,
  PlaceSelects,
  RemovalDialog,
  useChangeDive,
  type DiveDetail,
} from '@/feature/dive';
import { PlayerPicker } from '@/feature/diver';
import { Modal, QueryState, TextButton } from '@/ui';
import { useLineFocus } from '@/utils/focus';

interface TeamDialogProps {
  id: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** Someone may accept while it is open. */
const REFRESH = 3_000;

/** Who is in the dive, and their places, once it has started. */
export const TeamDialog = ({ id, open, onOpenChange }: TeamDialogProps) => (
  <Dialog.Root open={open} onOpenChange={onOpenChange}>
    <Modal>
      <Modal.Header>
        <Modal.Title>Équipe et postes</Modal.Title>
      </Modal.Header>
      <Modal.Content>
        <Team id={id} />
      </Modal.Content>
    </Modal>
  </Dialog.Root>
);

const Team = ({ id }: { id: string }) => {
  const query = useQuery({ ...diveQuery(id), refetchInterval: REFRESH });
  return (
    <QueryState query={query} loading="Lecture de l’équipe…">
      {(dive) => (dive ? <Members dive={dive} /> : null)}
    </QueryState>
  );
};

const Members = ({ dive }: { dive: DiveDetail }) => {
  const user = useAuthUser();
  const change = useChangeDive(dive.id);
  const lists = useLineFocus<HTMLDivElement>();
  /** Kept while its dialog closes. */
  const [leaving, setLeaving] = useState<DiveDetail['members'][number]>();
  const [isRemoving, setIsRemoving] = useState(false);
  const name = leaving?.name;

  return (
    <div className={styles.team} ref={lists}>
      <PlayerPicker
        label="Inviter un plongeur"
        hint="Il entre en plongée dès qu’il accepte, avec 3 PV et sans programme."
        excluded={[...dive.members, ...dive.guests].map(
          ({ dreadcastId }) => dreadcastId,
        )}
        disabled={change.isPending}
        onPick={({ dreadcastId }) =>
          change.mutate({ action: 'add', dreadcastId })
        }
      />
      {change.error ? (
        <p className={styles.error} role="alert">
          {change.error.message}
        </p>
      ) : null}
      <Guests dive={dive} />
      <ul
        className={styles.members}
        aria-label="Équipe"
        data-lines=""
        tabIndex={-1}
      >
        {dive.members.map((member) => {
          const isOwn = member.dreadcastId === user?.dreadcastId;
          return (
            <li key={member.dreadcastId}>
              <span className={styles.member}>
                <b>{member.name}</b>
                {isOwn ? null : (
                  <TextButton
                    data-act="remove"
                    aria-label={`Retirer ${member.name} de l’équipe`}
                    onClick={() => {
                      setLeaving(member);
                      setIsRemoving(true);
                    }}
                  >
                    Retirer
                  </TextButton>
                )}
              </span>
              <PlaceSelects dive={dive} member={member} />
            </li>
          );
        })}
      </ul>
      <p className={styles.hint}>
        Qui devient opérateur sort de la Matrice : ses programmes sont coupés.
      </p>
      <RemovalDialog
        dive={dive}
        member={leaving}
        open={isRemoving}
        onOpenChange={setIsRemoving}
        title={`Retirer ${name} de la plongée ?`}
        confirmLabel="Retirer"
        pendingLabel="Retrait…"
      >
        <p>
          {name} ne verra plus la plongée. Ses PV et son chargement sont
          perdus&nbsp;; le journal garde ce qui s’est passé.
        </p>
      </RemovalDialog>
    </div>
  );
};
