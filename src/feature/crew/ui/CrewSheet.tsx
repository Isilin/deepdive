import { useNavigate } from '@tanstack/react-router';
import { useState } from 'react';

import { useLeaveCrew, type Crew } from '../services/crew.api';
import styles from './Crew.module.css';
import { CrewPreview } from './CrewPreview';

import { Button, ConfirmDialog, Panel, Stack } from '@/ui';
import Routes from '@/utils/routes';

/** A team someone else leads: read, and left. */
export const CrewSheet = ({ crew }: { crew: Crew }) => {
  const navigate = useNavigate();
  const leave = useLeaveCrew();
  const [isLeaving, setIsLeaving] = useState(false);
  return (
    <div className={styles.form}>
      <Stack>
        <Panel title="Membres">
          <p className={styles.lead}>Équipe menée par {crew.owner.name}.</p>
          <CrewPreview crew={crew} />
        </Panel>
        {crew.own === 'accepted' ? (
          <div>
            <Button
              onClick={() => {
                leave.reset();
                setIsLeaving(true);
              }}
            >
              Quitter l’équipe
            </Button>
          </div>
        ) : null}
      </Stack>
      <ConfirmDialog
        open={isLeaving}
        onOpenChange={setIsLeaving}
        title={`Quitter ${crew.name} ?`}
        confirmLabel="Quitter"
        pendingLabel="Départ…"
        isPending={leave.isPending}
        error={leave.error?.message}
        onConfirm={() =>
          leave.mutate(crew.id, {
            onSuccess: () => void navigate({ to: Routes.crews, replace: true }),
          })
        }
      >
        <p>
          Ses prochaines plongées vous demanderont votre accord. Vous restez
          dans celles où vous êtes déjà.
        </p>
      </ConfirmDialog>
    </div>
  );
};
