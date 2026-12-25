import { useState } from 'react';

import { managesDive } from '../model/dive.team';
import { useChangeDive } from '../services/dive.api';
import styles from './PlaceSelects.module.css';

import { RoleSelects } from '@/feature/diver';
import { ConfirmDialog } from '@/ui';
import type { DiveRole } from '@server/feature/diver/diver.rules';

interface PlaceSelectsProps {
  diveId: string;
  dreadcastId: string;
  name: string;
  roles: ReadonlyArray<DiveRole>;
  /** Only their places let the player run this dive: losing them is asked. */
  isOwnHand: boolean;
}

/** Changes the places of a member at once. */
export const PlaceSelects = ({
  diveId,
  dreadcastId,
  name,
  roles,
  isOwnHand,
}: PlaceSelectsProps) => {
  const change = useChangeDive(diveId);
  /** Places that would take the caller's own hand off the dive. */
  const [resigning, setResigning] = useState<DiveRole[] | null>(null);

  const setRoles = (next: DiveRole[], onSuccess?: () => void) =>
    change.mutate({ action: 'roles', dreadcastId, roles: next }, { onSuccess });

  return (
    <>
      <RoleSelects
        name={name}
        roles={roles}
        disabled={change.isPending}
        onChange={(next) =>
          isOwnHand && !managesDive(next) ? setResigning(next) : setRoles(next)
        }
      />
      {change.error && !resigning ? (
        <p className={styles.error} role="alert">
          {change.error.message}
        </p>
      ) : null}
      <ConfirmDialog
        open={resigning !== null}
        onOpenChange={(open) => {
          if (!open) {
            setResigning(null);
          }
        }}
        title="Rendre les commandes ?"
        confirmLabel="Changer de poste"
        pendingLabel="Enregistrement…"
        isPending={change.isPending}
        error={change.error?.message}
        onConfirm={() => {
          if (resigning) {
            setRoles(resigning, () => setResigning(null));
          }
        }}
      >
        <p>
          Sans le poste de chef ou d’opérateur, vous ne pourrez plus organiser
          cette plongée.
        </p>
      </ConfirmDialog>
    </>
  );
};
