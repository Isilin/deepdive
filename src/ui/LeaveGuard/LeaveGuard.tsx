import { useBlocker } from '@tanstack/react-router';

import { ConfirmDialog } from '../ConfirmDialog';

/**
 * Asks before leaving a form with changes that are not saved. `isDirty` is
 * read when leaving: a form just saved lets go at once.
 */
export const LeaveGuard = ({ isDirty }: { isDirty: () => boolean }) => {
  const { status, proceed, reset } = useBlocker({
    // A sheet opens beside the page: the form stays.
    shouldBlockFn: ({ current, next }) =>
      current.pathname !== next.pathname && isDirty(),
    enableBeforeUnload: isDirty,
    withResolver: true,
  });
  return (
    <ConfirmDialog
      open={status === 'blocked'}
      onOpenChange={(open) => {
        if (!open) {
          reset?.();
        }
      }}
      title="Quitter sans enregistrer ?"
      confirmLabel="Quitter"
      isDestructive
      pendingLabel="Quitter"
      cancelLabel="Rester"
      onConfirm={() => proceed?.()}
    >
      <p>Vos modifications sur cette page seront perdues.</p>
    </ConfirmDialog>
  );
};
