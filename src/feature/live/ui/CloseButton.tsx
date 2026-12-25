import { useState } from 'react';

import { useDiveStep } from '@/feature/dive';
import { Button, ConfirmDialog } from '@/ui';

/** Ends the dive for the whole team. */
export const CloseButton = ({
  id,
  isLost,
}: {
  id: string;
  isLost: boolean;
}) => {
  const step = useDiveStep(id);
  const [isAsking, setIsAsking] = useState(false);
  return (
    <>
      <Button
        disabled={isLost}
        onClick={() => {
          step.reset();
          setIsAsking(true);
        }}
      >
        Clôturer
      </Button>
      <ConfirmDialog
        open={isAsking}
        onOpenChange={setIsAsking}
        title="Clôturer la plongée ?"
        confirmLabel="Clôturer"
        pendingLabel="Clôture…"
        isPending={step.isPending}
        error={step.error?.message}
        onConfirm={() => step.mutate({ step: 'end' })}
      >
        <p>
          Le timer s’arrête pour toute l’équipe ; PV, programmes et journal
          restent en l’état. Vous pourrez ensuite rédiger le compte rendu, ou
          rouvrir la plongée.
        </p>
      </ConfirmDialog>
    </>
  );
};
