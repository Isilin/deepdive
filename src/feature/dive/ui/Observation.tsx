import { useNavigate } from '@tanstack/react-router';

import {
  useChangeDive,
  useRemoveObserver,
  type DiveDetail,
} from '../services/dive.api';
import { GuestList } from './Guests';
import styles from './Observation.module.css';
import { ShareLink } from './ShareLink';

import { useAuthUser } from '@/feature/auth';
import { PlayerPicker } from '@/feature/diver';
import { Button, ErrorText, Note, Panel, TextButton, UndoLine } from '@/ui';
import { useLineFocus } from '@/utils/focus';
import Routes from '@/utils/routes';
import { useUndoable } from '@/utils/undoable';

type Watched = Pick<DiveDetail, 'id' | 'access' | 'observers' | 'isShared'>;

/** Who watches the dive without being in it. Nothing when nobody does. */
export const ObservationPanel = ({ dive }: { dive: DiveDetail }) =>
  dive.access.manage ? (
    <Panel title="Observateurs">
      <Observers dive={dive} />
    </Panel>
  ) : (
    <Watchers dive={dive} />
  );

/** For those who run the dive: who watches it, and by which link. */
export const Observers = ({ dive }: { dive: DiveDetail }) => {
  const change = useChangeDive(dive.id);
  const remove = useRemoveObserver(dive.id);
  const error = change.error ?? remove.error;
  const lists = useLineFocus<HTMLDivElement>();
  return (
    <div className={styles.observers} ref={lists}>
      {dive.observers.length > 0 ? (
        <ul
          className={styles.list}
          aria-label="Observateurs"
          data-lines=""
          tabIndex={-1}
        >
          {dive.observers.map(({ dreadcastId, name }) => (
            <ObserverLine
              key={dreadcastId}
              name={name}
              isBusy={remove.isPending}
              onRemove={() => {
                change.reset();
                remove.mutate(dreadcastId);
              }}
            />
          ))}
        </ul>
      ) : null}
      <GuestList dive={dive} label="Invitations à observer" observers />
      {dive.endedAt ? null : (
        <PlayerPicker
          label="Inviter un observateur"
          hint="Il lit le briefing et suit le direct, sans rien changer ni compter dans l’équipe."
          excluded={[
            ...dive.members,
            ...dive.guests,
            ...dive.observers,
            ...(dive.creator ? [dive.creator] : []),
          ].map(({ dreadcastId }) => dreadcastId)}
          disabled={change.isPending}
          onPick={({ dreadcastId }) => {
            remove.reset();
            change.mutate({ action: 'observer', dreadcastId });
          }}
        />
      )}
      <ErrorText>{error?.message}</ErrorText>
      <ShareLink dive={dive} />
    </div>
  );
};

const ObserverLine = ({
  name,
  isBusy,
  onRemove,
}: {
  name: string;
  isBusy: boolean;
  onRemove: () => void;
}) => {
  const removal = useUndoable(onRemove);
  return (
    <li>
      {removal.isWaiting ? (
        <UndoLine act="remove" onUndo={removal.cancel}>
          {name} n’observe plus.
        </UndoLine>
      ) : (
        <>
          <b>{name}</b>
          <TextButton
            data-act="remove"
            aria-label={`Retirer l’observateur ${name}`}
            disabled={isBusy}
            onClick={removal.start}
          >
            Retirer
          </TextButton>
        </>
      )}
    </li>
  );
};

/** For the others: the team knows who watches, an observer may leave. */
const Watchers = ({ dive }: { dive: Watched }) =>
  isWatched(dive) ? (
    <Panel title="Observateurs">
      {dive.access.observe ? (
        <p className={styles.observing}>Vous observez cette plongée.</p>
      ) : null}
      <WatchersDetails dive={dive} />
    </Panel>
  ) : null;

export const isWatched = ({ observers, isShared }: Watched) =>
  observers.length > 0 || isShared;

/** "1 observateur, lien actif": all the team needs during the dive. */
export const watchersLine = ({ access, observers, isShared }: Watched) => {
  if (access.observe) {
    return 'Vous observez cette plongée';
  }
  const count = observers.length;
  return [
    count === 0 ? null : `${count} observateur${count > 1 ? 's' : ''}`,
    isShared ? (count === 0 ? 'Lien actif' : 'lien actif') : null,
  ]
    .filter((part) => part !== null)
    .join(', ');
};

/** Who watches, by which link, and the way out for an observer. */
export const WatchersDetails = ({ dive }: { dive: Watched }) => {
  const navigate = useNavigate();
  const user = useAuthUser();
  const remove = useRemoveObserver(dive.id);
  const { access, observers, isShared } = dive;
  const departure = useUndoable(() => {
    if (user) {
      remove.mutate(user.dreadcastId, {
        onSuccess: () => void navigate({ to: Routes.dives, replace: true }),
      });
    }
  });
  return (
    <div className={styles.observers}>
      {access.observe ? (
        <p>Vous voyez ce que voit l’équipe, sans rien changer.</p>
      ) : null}
      {observers.length > 0 ? (
        <p>{observers.map(({ name }) => name).join(', ')}</p>
      ) : null}
      {isShared ? (
        <Note>
          La plongée se regarde aussi par un lien, sans compte. Le briefing
          reste à l’équipe.
        </Note>
      ) : null}
      {!access.observe ? null : departure.isWaiting ? (
        <UndoLine onUndo={departure.cancel}>
          Vous n’observez plus cette plongée.
        </UndoLine>
      ) : (
        <Button isPending={remove.isPending} onClick={departure.start}>
          {remove.isPending ? 'Départ…' : 'Ne plus observer'}
        </Button>
      )}
      <ErrorText>{remove.error?.message}</ErrorText>
    </div>
  );
};
