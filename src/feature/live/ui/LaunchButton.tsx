import { useState } from 'react';

import { useStartDive } from '../services/live.api';
import styles from './LaunchButton.module.css';

import {
  LateJoin,
  launchAlerts,
  waitingGuests,
  type DiveDetail,
} from '@/feature/dive';
import { Button, ConfirmDialog } from '@/ui';

/** Starts the clock for the whole team. */
export const LaunchButton = ({ dive }: { dive: DiveDetail }) => {
  const start = useStartDive(dive.id);
  const [isAsking, setIsAsking] = useState(false);
  const alerts = launchAlerts(dive);
  return (
    <>
      <Button
        variant="primary"
        onClick={() => {
          start.reset();
          setIsAsking(true);
        }}
      >
        Lancer la plongée
      </Button>
      <ConfirmDialog
        open={isAsking}
        onOpenChange={setIsAsking}
        title={`Lancer ${dive.name} ?`}
        confirmLabel="Lancer"
        pendingLabel="Lancement…"
        isPending={start.isPending}
        error={start.error?.message}
        onConfirm={() => start.mutate()}
        fields={
          waitingGuests(dive).length > 0 ? <LateJoin dive={dive} /> : null
        }
      >
        <p>
          Le timer démarre pour toute l’équipe. En plongée, l’opérateur échange
          les programmes ; un oubli se corrige sans tout arrêter.
        </p>
        {alerts.length > 0 ? (
          <ul className={styles.alerts} aria-label="À vérifier">
            {alerts.map((alert) => (
              <li key={alert}>{alert}</li>
            ))}
          </ul>
        ) : null}
      </ConfirmDialog>
    </>
  );
};
