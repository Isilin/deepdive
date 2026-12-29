import { useState } from 'react';

import { OutcomeChoice, useDiveStep } from '@/feature/dive';
import { Button, ConfirmDialog } from '@/ui';
import type { DiveOutcome } from '@server/feature/dive/dive.rules';

/** Ends the dive for the whole team, once confirmed. */
export const CloseDialog = ({
  id,
  objective,
  open,
  onOpenChange,
}: {
  id: string;
  /** What the outcome is judged against. */
  objective: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) => {
  const step = useDiveStep(id);
  const [outcome, setOutcome] = useState<DiveOutcome | null>(null);
  const change = (next: boolean) => {
    if (!next) {
      step.reset();
      setOutcome(null);
    }
    onOpenChange(next);
  };
  return (
    <ConfirmDialog
      open={open}
      onOpenChange={change}
      title="Clôturer la plongée ?"
      confirmLabel="Clôturer"
      pendingLabel="Clôture…"
      isPending={step.isPending}
      error={step.error?.message}
      onConfirm={() => step.mutate({ step: 'end', outcome })}
      fields={<OutcomeChoice outcome={outcome} onChange={setOutcome} />}
    >
      <p>
        Le timer s’arrête pour toute l’équipe ; PV, programmes et journal
        restent en l’état. Vous pourrez ensuite rédiger le compte rendu, ou
        rouvrir la plongée.
      </p>
      {objective ? <p>Objectif : {objective}</p> : null}
    </ConfirmDialog>
  );
};

/** In the header, where there is room for it. */
export const CloseButton = ({
  id,
  objective,
  isLost,
}: {
  id: string;
  objective: string;
  isLost: boolean;
}) => {
  const [isAsking, setIsAsking] = useState(false);
  return (
    <>
      <Button disabled={isLost} onClick={() => setIsAsking(true)}>
        Clôturer
      </Button>
      <CloseDialog
        id={id}
        objective={objective}
        open={isAsking}
        onOpenChange={setIsAsking}
      />
    </>
  );
};
