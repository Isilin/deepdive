import { useState } from 'react';

import { useStartDive } from '../services/live.api';
import styles from './LaunchButton.module.css';

import { teamAlerts, type DiveDetail } from '@/feature/dive';
import { Button, ConfirmDialog } from '@/ui';

/** Starts the clock for the whole team. */
export const LaunchButton = ({ dive }: { dive: DiveDetail }) => {
  const start = useStartDive(dive.id);
  const [isAsking, setIsAsking] = useState(false);
  const alerts = teamAlerts(dive.members);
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
      >
        <p>
          Le timer démarre pour toute l’équipe. L’équipe et les chargements ne
          changeront plus : en plongée, l’opérateur échange les programmes.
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
