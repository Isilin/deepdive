import { Dialog } from '@base-ui/react/dialog';
import { useQuery } from '@tanstack/react-query';
import { useRef, useState } from 'react';

import { BriefingEditor, diveQuery } from '@/feature/dive';
import { ConfirmDialog, Modal, QueryState } from '@/ui';

interface BriefingDialogProps {
  id: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** Over the live screen: the clock and the alerts come back at once. */
export const BriefingDialog = ({
  id,
  open,
  onOpenChange,
}: BriefingDialogProps) => {
  const isDirty = useRef(false);
  const [isLeaving, setIsLeaving] = useState(false);
  const leave = () => {
    isDirty.current = false;
    setIsLeaving(false);
    onOpenChange(false);
  };
  return (
    <>
      <Dialog.Root
        open={open}
        onOpenChange={(isOpen) => {
          if (isDirty.current && !isOpen) {
            setIsLeaving(true);
          } else {
            onOpenChange(isOpen);
          }
        }}
      >
        <Modal>
          <Modal.Header>
            <Modal.Title>Objectif et briefing</Modal.Title>
          </Modal.Header>
          <Modal.Content>
            <Editor
              id={id}
              onChange={() => {
                isDirty.current = true;
              }}
              onSaved={leave}
            />
          </Modal.Content>
        </Modal>
      </Dialog.Root>
      <ConfirmDialog
        open={isLeaving}
        onOpenChange={setIsLeaving}
        title="Fermer sans enregistrer ?"
        confirmLabel="Fermer"
        isDestructive
        pendingLabel="Fermer"
        cancelLabel="Continuer"
        onConfirm={leave}
      >
        <p>Vos modifications du briefing seront perdues.</p>
      </ConfirmDialog>
    </>
  );
};

const Editor = ({
  id,
  onChange,
  onSaved,
}: {
  id: string;
  onChange: () => void;
  onSaved: () => void;
}) => {
  // The live screen does not read the dive again: what is kept may be old.
  const query = useQuery({ ...diveQuery(id), refetchOnMount: 'always' });
  if (!query.isFetchedAfterMount) {
    return <output>Lecture du briefing…</output>;
  }
  return (
    <QueryState query={query} loading="Lecture du briefing…">
      {(dive) =>
        dive ? (
          <BriefingEditor dive={dive} onChange={onChange} onSaved={onSaved} />
        ) : (
          <p>Cette plongée n’existe plus.</p>
        )
      }
    </QueryState>
  );
};
