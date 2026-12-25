import { Dialog } from '@base-ui/react/dialog';
import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';

import styles from './TeamDialog.module.css';

import { useAuthUser } from '@/feature/auth';
import {
  diveQuery,
  diverName,
  PlaceSelects,
  useChangeDive,
  useRemoveMember,
  type DiveDetail,
} from '@/feature/dive';
import { PlayerPicker } from '@/feature/diver';
import { ConfirmDialog, Modal, QueryState, TextButton } from '@/ui';

interface TeamDialogProps {
  id: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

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
  const query = useQuery(diveQuery(id));
  return (
    <QueryState query={query} loading="Lecture de l’équipe…">
      {(dive) => (dive ? <Members dive={dive} /> : null)}
    </QueryState>
  );
};

const Members = ({ dive }: { dive: DiveDetail }) => {
  const user = useAuthUser();
  const change = useChangeDive(dive.id);
  const remove = useRemoveMember(dive.id);
  /** Kept while its dialog closes. */
  const [leaving, setLeaving] = useState<DiveDetail['members'][number]>();
  const [isRemoving, setIsRemoving] = useState(false);
  const name = leaving && diverName(leaving);

  return (
    <div className={styles.team}>
      <PlayerPicker
        label="Ajouter un plongeur"
        hint="Entre dans la plongée aussitôt, avec 3 PV et sans programme."
        excluded={dive.members.map(({ dreadcastId }) => dreadcastId)}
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
      <ul className={styles.members} aria-label="Équipe">
        {dive.members.map((member) => {
          const isOwn = member.dreadcastId === user?.dreadcastId;
          return (
            <li key={member.dreadcastId}>
              <span className={styles.member}>
                <b>{diverName(member)}</b>
                {isOwn ? null : (
                  <TextButton
                    aria-label={`Retirer ${diverName(member)} de l’équipe`}
                    onClick={() => {
                      remove.reset();
                      setLeaving(member);
                      setIsRemoving(true);
                    }}
                  >
                    Retirer
                  </TextButton>
                )}
              </span>
              <PlaceSelects
                diveId={dive.id}
                dreadcastId={member.dreadcastId}
                name={diverName(member)}
                roles={member.roles}
                isOwnHand={isOwn && !dive.access.remove}
              />
            </li>
          );
        })}
      </ul>
      <p className={styles.hint}>
        Qui devient opérateur sort de la Matrice : ses programmes sont coupés.
      </p>
      <ConfirmDialog
        open={isRemoving}
        onOpenChange={setIsRemoving}
        title={`Retirer ${name} de la plongée ?`}
        confirmLabel="Retirer"
        pendingLabel="Retrait…"
        isPending={remove.isPending}
        error={remove.error?.message}
        onConfirm={() => {
          if (leaving) {
            remove.mutate(leaving.dreadcastId, {
              onSuccess: () => setIsRemoving(false),
            });
          }
        }}
      >
        <p>
          {name} ne verra plus la plongée. Ses PV et son chargement sont
          perdus&nbsp;; le journal garde ce qui s’est passé.
        </p>
      </ConfirmDialog>
    </div>
  );
};
