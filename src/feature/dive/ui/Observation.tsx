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
import { Button, Panel, TextButton } from '@/ui';
import Routes from '@/utils/routes';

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
  return (
    <div className={styles.observers}>
      {dive.observers.length > 0 ? (
        <ul className={styles.list} aria-label="Observateurs">
          {dive.observers.map(({ dreadcastId, name }) => (
            <li key={dreadcastId}>
              <b>{name}</b>
              <TextButton
                aria-label={`Retirer l’observateur ${name}`}
                disabled={remove.isPending}
                onClick={() => {
                  change.reset();
                  remove.mutate(dreadcastId);
                }}
              >
                Retirer
              </TextButton>
            </li>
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
      {error ? (
        <p className={styles.error} role="alert">
          {error.message}
        </p>
      ) : null}
      <ShareLink dive={dive} />
    </div>
  );
};

/** For the others: the team knows who watches, an observer may leave. */
export const Watchers = ({ dive }: { dive: Watched }) => {
  const navigate = useNavigate();
  const user = useAuthUser();
  const remove = useRemoveObserver(dive.id);
  const { access, observers, isShared } = dive;
  if (observers.length === 0 && !isShared) {
    return null;
  }
  return (
    <Panel title="Observateurs">
      <div className={styles.observers}>
        {access.observe ? (
          <p>
            Vous observez cette plongée : vous voyez ce que voit l’équipe, sans
            rien changer.
          </p>
        ) : null}
        {observers.length > 0 ? (
          <p>{observers.map(({ name }) => name).join(', ')}</p>
        ) : null}
        {isShared ? (
          <p className={styles.muted}>
            La plongée se regarde aussi par un lien, sans compte. Le briefing
            reste à l’équipe.
          </p>
        ) : null}
        {access.observe && user ? (
          <Button
            disabled={remove.isPending}
            onClick={() =>
              remove.mutate(user.dreadcastId, {
                onSuccess: () =>
                  void navigate({ to: Routes.dives, replace: true }),
              })
            }
          >
            Ne plus observer
          </Button>
        ) : null}
        {remove.error ? (
          <p className={styles.error} role="alert">
            {remove.error.message}
          </p>
        ) : null}
      </div>
    </Panel>
  );
};
