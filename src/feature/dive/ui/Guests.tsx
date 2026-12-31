import { useId } from 'react';

import { waitingGuests } from '../model/dive.team';
import { useChangeDive, type DiveDetail } from '../services/dive.api';
import styles from './Guests.module.css';

import { ErrorText, Switch, Tag, TextButton, UndoLine } from '@/ui';
import { useUndoable } from '@/utils/undoable';
import { DIVE_ROLE_LABELS } from '@server/feature/diver/diver.rules';

const STATUS = {
  pending: { label: 'En attente', tone: 'neutral' },
  expired: { label: 'Expirée au lancement', tone: 'warning' },
  declined: { label: 'Refusée', tone: 'danger' },
} as const;

/** Those asked to dive, or to watch: each beside who already does. */
export const GuestList = ({
  dive,
  label,
  observers = false,
}: {
  dive: DiveDetail;
  label: string;
  observers?: boolean;
}) => {
  const change = useChangeDive(dive.id);
  const guests = dive.guests.filter(
    ({ isObserver }) => isObserver === observers,
  );
  if (guests.length === 0) {
    return null;
  }
  return (
    <>
      <ul
        className={styles.list}
        aria-label={label}
        data-lines=""
        tabIndex={-1}
      >
        {guests.map((guest) => (
          <GuestLine
            key={guest.dreadcastId}
            guest={guest}
            isBusy={change.isPending}
            onInvite={() =>
              change.mutate({
                action: observers ? 'observer' : 'add',
                dreadcastId: guest.dreadcastId,
              })
            }
            onRemove={() =>
              change.mutate({
                action: 'uninvite',
                dreadcastId: guest.dreadcastId,
              })
            }
          />
        ))}
      </ul>
      <ErrorText>{change.error?.message}</ErrorText>
    </>
  );
};

const GuestLine = ({
  guest: { name, roles, status },
  isBusy,
  onInvite,
  onRemove,
}: {
  guest: DiveDetail['guests'][number];
  isBusy: boolean;
  onInvite: () => void;
  onRemove: () => void;
}) => {
  const removal = useUndoable(onRemove);
  return (
    <li aria-label={name}>
      {removal.isWaiting ? (
        <UndoLine act="uninvite" onUndo={removal.cancel}>
          Invitation de {name} retirée.
        </UndoLine>
      ) : (
        <>
          <span className={styles.who}>
            <b>{name}</b>
            {roles.length > 0 ? (
              <span className={styles.muted}>
                {roles.map((role) => DIVE_ROLE_LABELS[role]).join(', ')}
              </span>
            ) : null}
            <Tag tone={STATUS[status].tone}>{STATUS[status].label}</Tag>
          </span>
          <span className={styles.actions}>
            {status === 'pending' ? null : (
              <TextButton
                data-act="invite"
                aria-label={`Inviter ${name} de nouveau`}
                disabled={isBusy}
                onClick={onInvite}
              >
                Inviter de nouveau
              </TextButton>
            )}
            <TextButton
              data-act="uninvite"
              aria-label={`Retirer l’invitation de ${name}`}
              disabled={isBusy}
              onClick={removal.start}
            >
              Retirer
            </TextButton>
          </span>
        </>
      )}
    </li>
  );
};

/** Who was asked to come and is not in the team yet, for those who run it. */
export const Guests = ({ dive }: { dive: DiveDetail }) =>
  dive.access.manage ? (
    <div className={styles.guests}>
      <GuestList dive={dive} label="Invitations" />
      {/* Before the launch, it only matters to those who have not answered. */}
      {dive.startedAt || waitingGuests(dive).length > 0 ? (
        <LateJoin dive={dive} />
      ) : null}
    </div>
  ) : null;

/** Whether an invitation outlives the launch. Kept as soon as it is set. */
export const LateJoin = ({ dive }: { dive: DiveDetail }) => {
  const change = useChangeDive(dive.id);
  const id = useId();
  return (
    <>
      <label className={styles.late} htmlFor={id}>
        <span>
          <b>Rejoindre en cours</b>
          <span className={styles.muted}>
            {dive.startedAt
              ? dive.lateJoin
                ? 'Les invitations envoyées avant le lancement restent valables.'
                : 'Les invitations envoyées avant le lancement ont expiré ; les suivantes sont valables.'
              : dive.lateJoin
                ? 'Une invitation en attente reste valable après le lancement.'
                : 'Une invitation en attente expire au lancement.'}
          </span>
        </span>
        <Switch
          id={id}
          checked={dive.lateJoin}
          disabled={change.isPending}
          onChange={({ target }) =>
            change.mutate({ action: 'late', lateJoin: target.checked })
          }
        />
      </label>
      <ErrorText>{change.error?.message}</ErrorText>
    </>
  );
};
