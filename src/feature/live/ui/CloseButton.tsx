import { useState } from 'react';

import { OutcomeChoice, useDiveStep } from '@/feature/dive';
import { Button, ConfirmDialog } from '@/ui';
import type { DiveOutcome } from '@server/feature/dive/dive.rules';

/** Ends the dive for the whole team. */
export const CloseButton = ({
  id,
  objective,
  isLost,
}: {
  id: string;
  /** What the outcome is judged against. */
  objective: string;
  isLost: boolean;
}) => {
  const step = useDiveStep(id);
  const [isAsking, setIsAsking] = useState(false);
  const [outcome, setOutcome] = useState<DiveOutcome | null>(null);
  return (
    <>
      <Button
        disabled={isLost}
        onClick={() => {
          step.reset();
          setOutcome(null);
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
    </>
  );
};
