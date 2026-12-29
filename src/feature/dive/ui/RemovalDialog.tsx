import { useState, type ReactNode } from 'react';

import {
  useRemoveMember,
  type DiveDetail,
  type DiveMember,
} from '../services/dive.api';
import { heirsOf, SuccessorField } from './SuccessorField';

import { ConfirmDialog } from '@/ui';

interface RemovalDialogProps {
  dive: DiveDetail;
  /** Kept while the dialog closes. */
  member: DiveMember | undefined;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  confirmLabel: string;
  pendingLabel: string;
  onRemoved?: () => void;
  /** What they lose. */
  children: ReactNode;
}

/** Someone goes. A leader first says who leads after them. */
export const RemovalDialog = ({
  dive,
  member,
  open,
  onOpenChange,
  onRemoved,
  ...dialog
}: RemovalDialogProps) => {
  const remove = useRemoveMember(dive.id);
  const [chosen, setChosen] = useState('');
  const heirs = heirsOf(dive.members, member);
  // Someone else may have changed the team behind the dialog.
  const successor = heirs.some(({ dreadcastId }) => dreadcastId === chosen)
    ? chosen
    : '';

  const change = (next: boolean) => {
    if (!next) {
      remove.reset();
      setChosen('');
    }
    onOpenChange(next);
  };

  return (
    <ConfirmDialog
      {...dialog}
      // Their loadout goes with them.
      isDestructive
      open={open}
      onOpenChange={change}
      fields={
        heirs.length > 0 ? (
          <SuccessorField
            heirs={heirs}
            value={successor}
            onChange={setChosen}
          />
        ) : null
      }
      isReady={heirs.length === 0 || successor !== ''}
      isPending={remove.isPending}
      error={remove.error?.message}
      onConfirm={() => {
        if (member) {
          remove.mutate(
            {
              dreadcastId: member.dreadcastId,
              successor: successor || undefined,
            },
            {
              onSuccess: () => {
                change(false);
                onRemoved?.();
              },
            },
          );
        }
      }}
    />
  );
};
