import { useQuery } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import type { ReactNode } from 'react';

import { invitationsQuery, useAnswer } from '../services/invitation.api';
import styles from './Invitations.module.css';

import { CrewPreview } from '@/feature/crew';
import { formatDiveDate } from '@/feature/dive';
import { Button, Panel } from '@/ui';
import Routes from '@/utils/routes';
import {
  DIVE_ROLE_LABELS,
  type DiveRole,
} from '@server/feature/diver/diver.rules';

const placesOf = (roles: ReadonlyArray<DiveRole>) =>
  roles.map((role) => DIVE_ROLE_LABELS[role]).join(', ');

/** Dives that ask the player to come. Nothing without one. */
export const DiveInvitations = () => {
  const { data } = useQuery(invitationsQuery);
  const navigate = useNavigate();
  if (!data || data.dives.length === 0) {
    return null;
  }
  return (
    <Panel title="Invitations à une plongée">
      <ul className={styles.list}>
        {data.dives.map((dive) => (
          <Invitation
            key={dive.id}
            to="dives"
            id={dive.id}
            name={dive.name}
            about={
              dive.startedAt ? 'En cours' : formatDiveDate(dive.scheduledAt)
            }
            from={dive.invitedBy}
            onAccepted={() =>
              void navigate({ to: Routes.dive, params: { id: dive.id } })
            }
          >
            {dive.objective ? (
              <p className={styles.objective}>{dive.objective}</p>
            ) : null}
            {dive.isObserver ? (
              <p>
                En <b>observateur</b> : vous suivez la plongée sans y prendre
                part.
              </p>
            ) : null}
            <p>
              {dive.roles.length > 0 ? (
                <>
                  Votre poste : <b>{placesOf(dive.roles)}</b>.{' '}
                </>
              ) : null}
              {dive.members.length > 0 ? (
                <>
                  Déjà dans l’équipe :{' '}
                  {dive.members
                    .map(({ name, roles }) =>
                      roles.length > 0 ? `${name} (${placesOf(roles)})` : name,
                    )
                    .join(', ')}
                  .
                </>
              ) : null}
            </p>
          </Invitation>
        ))}
      </ul>
    </Panel>
  );
};

/** Teams that ask the player to join. Nothing without one. */
export const CrewInvitations = () => {
  const { data } = useQuery(invitationsQuery);
  if (!data || data.crews.length === 0) {
    return null;
  }
  return (
    <Panel title="Invitations dans une équipe">
      <ul className={styles.list}>
        {data.crews.map((crew) => (
          <Invitation
            key={crew.id}
            to="crews"
            id={crew.id}
            name={crew.name}
            from={crew.owner.name}
          >
            <p>
              En acceptant, vous entrez dans ses plongées sans autre invitation.
              Vous pourrez la quitter.
            </p>
            <CrewPreview crew={crew} />
          </Invitation>
        ))}
      </ul>
    </Panel>
  );
};

const Invitation = ({
  to,
  id,
  name,
  about,
  from,
  onAccepted,
  children,
}: {
  to: 'dives' | 'crews';
  id: string;
  name: string;
  about?: string;
  /** Who asks. */
  from: string | null;
  onAccepted?: () => void;
  children: ReactNode;
}) => {
  const answer = useAnswer();
  return (
    <li aria-label={name}>
      <div className={styles.what}>
        <p className={styles.name}>{name}</p>
        <p className={styles.muted}>
          {[about, from && `Invitation de ${from}`].filter(Boolean).join(' · ')}
        </p>
        {children}
      </div>
      <div className={styles.answers}>
        <Button
          disabled={answer.isPending}
          aria-label={`Refuser ${name}`}
          onClick={() => answer.mutate({ to, id, accepts: false })}
        >
          Refuser
        </Button>
        <Button
          variant="primary"
          disabled={answer.isPending}
          aria-label={`Accepter ${name}`}
          onClick={() =>
            answer.mutate(
              { to, id, accepts: true },
              { onSuccess: () => onAccepted?.() },
            )
          }
        >
          Accepter
        </Button>
      </div>
      {answer.error ? (
        <p className={styles.error} role="alert">
          {answer.error.message}
        </p>
      ) : null}
    </li>
  );
};
