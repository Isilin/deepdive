import { useState } from 'react';

import { formatElapsed, startFrom } from '../model/live.format';
import { useSetStart, type FollowedDive } from '../services/live.api';
import styles from './StartDialog.module.css';
import { useNow } from './useNow';

import { formatHour } from '@/feature/dive';
import { ConfirmDialog, Field, TextInput } from '@/ui';

interface StartDialogProps {
  live: Pick<FollowedDive, 'id' | 'startedAt' | 'clockOffset'>;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

/** The clock was started late, or early: the hour is enough to correct it. */
export const StartDialog = ({ live, open, onOpenChange }: StartDialogProps) => {
  const setStart = useSetStart(live.id);
  const current = formatHour(live.startedAt);
  /** null: not touched yet. */
  const [typed, setTyped] = useState<string | null>(null);
  const hour = typed ?? current;
  const isHour = startFrom(hour, 0) !== null;

  const change = (isOpen: boolean) => {
    setTyped(null);
    setStart.reset();
    onOpenChange(isOpen);
  };

  return (
    <ConfirmDialog
      open={open}
      onOpenChange={change}
      title="Corriger l’heure de début"
      confirmLabel="Corriger"
      pendingLabel="Correction…"
      startsInField
      isReady={isHour}
      isPending={setStart.isPending}
      error={setStart.error?.message}
      onConfirm={() => {
        const start = startFrom(hour, Date.now() + live.clockOffset);
        // The same minute: the seconds it has are the right ones.
        if (hour === current) {
          change(false);
        } else if (start !== null) {
          setStart.mutate(new Date(start).toISOString(), {
            onSuccess: () => change(false),
          });
        }
      }}
    >
      <div className={styles.start}>
        <Field
          label="Début de la plongée"
          error={isHour ? undefined : 'Donnez l’heure et les minutes.'}
        >
          {(control) => (
            <TextInput
              {...control}
              type="time"
              value={hour}
              onChange={({ target }) => setTyped(target.value)}
            />
          )}
        </Field>
        {isHour ? (
          <p>
            Le timer indiquera{' '}
            <NextTimer hour={hour === current ? null : hour} live={live} /> pour
            toute l’équipe.
          </p>
        ) : null}
      </div>
    </ConfirmDialog>
  );
};

/** What the timer will say; as it is while the hour is not touched. */
const NextTimer = ({
  hour,
  live: { startedAt, clockOffset },
}: Pick<StartDialogProps, 'live'> & { hour: string | null }) => {
  const now = useNow(clockOffset);
  const start = hour === null ? null : startFrom(hour, now);
  return <b>{formatElapsed(now - (start ?? Date.parse(startedAt)))}</b>;
};
