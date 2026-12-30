import { useQuery } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { useState, type ReactNode } from 'react';

import {
  invitationsQuery,
  useAnswer,
  type DiveInvitation,
} from '../services/invitation.api';
import styles from './Invitations.module.css';

import { CrewPreview } from '@/feature/crew';
import { formatDiveDate } from '@/feature/dive';
import { Button, ErrorText, Note, Panel, QueryState, UndoLine } from '@/ui';
import Routes from '@/utils/routes';
import { useUndoable } from '@/utils/undoable';
import {
  DIVE_ROLE_LABELS,
  type DiveRole,
} from '@server/feature/diver/diver.rules';

const placesOf = (roles: ReadonlyArray<DiveRole>) =>
  roles.map((role) => DIVE_ROLE_LABELS[role]).join(', ');

/** Dives that ask the player to come. Nothing without one. */
export const DiveInvitations = () => {
  const { data } = useQuery(invitationsQuery);
  if (!data || data.dives.length === 0) {
    return null;
  }
  return (
    <Panel title="Invitations à une plongée">
      <ul className={styles.list}>
        {data.dives.map((dive) => (
          <ToDive key={dive.id} dive={dive} />
        ))}
      </ul>
    </Panel>
  );
};

/**
 * The page of a dive, for whoever has only been asked to come: they answer
 * there. Anyone else reads the children.
 */
export const InvitedDive = ({
  id,
  children,
}: {
  id: string;
  children: ReactNode;
}) => {
  const query = useQuery(invitationsQuery);
  const navigate = useNavigate();
  const found = query.data?.dives.find((dive) => dive.id === id);
  // Once answered it is no longer in the list, and the dive is not read yet.
  const [known, setKnown] = useState(found);
  if (found && found !== known) {
    setKnown(found);
  }
  const dive = found ?? known;
  return (
    <QueryState query={query} loading="Lecture de la plongée…">
      {() =>
        dive ? (
          <Panel title="On vous invite à cette plongée">
            <ul className={styles.list}>
              <ToDive
                dive={dive}
                onRefused={() => void navigate({ to: Routes.dives })}
              />
            </ul>
          </Panel>
        ) : (
          children
        )
      }
    </QueryState>
  );
};

const ToDive = ({
  dive,
  onRefused,
}: {
  dive: DiveInvitation;
  onRefused?: () => void;
}) => {
  const navigate = useNavigate();
  return (
    <Invitation
      to="dives"
      id={dive.id}
      name={dive.name}
      about={dive.startedAt ? 'En cours' : formatDiveDate(dive.scheduledAt)}
      from={dive.invitedBy}
      onAccepted={() =>
        void navigate({ to: Routes.dive, params: { id: dive.id } })
      }
      onRefused={onRefused}
    >
      {dive.objective ? (
        <p className={styles.objective}>{dive.objective}</p>
      ) : null}
      {dive.isObserver ? (
        <p>
          En <b>observateur</b> : vous suivez la plongée sans y prendre part.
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
  onRefused,
  children,
}: {
  to: 'dives' | 'crews';
  id: string;
  name: string;
  about?: string;
  /** Who asks. */
  from: string | null;
  onAccepted?: () => void;
  onRefused?: () => void;
  children: ReactNode;
}) => {
  const answer = useAnswer();
  const refusal = useUndoable(() =>
    answer.mutate(
      { to, id, accepts: false },
      { onSuccess: () => onRefused?.() },
    ),
  );
  const isAccepting = answer.isPending && answer.variables.accepts;
  return (
    <li aria-label={name}>
      <div className={styles.what}>
        <p className={styles.name}>{name}</p>
        <Note>
          {[about, from && `Invitation de ${from}`].filter(Boolean).join(' · ')}
        </Note>
        {children}
      </div>
      {refusal.isWaiting ? (
        <UndoLine onUndo={refusal.cancel}>Invitation refusée.</UndoLine>
      ) : (
        <div className={styles.answers}>
          <Button
            isPending={answer.isPending && !isAccepting}
            disabled={answer.isPending}
            aria-label={`Refuser ${name}`}
            onClick={() => {
              answer.reset();
              refusal.start();
            }}
          >
            {answer.isPending && !isAccepting ? 'Refus…' : 'Refuser'}
          </Button>
          <Button
            variant="primary"
            isPending={isAccepting}
            disabled={answer.isPending}
            aria-label={`Accepter ${name}`}
            onClick={() =>
              answer.mutate(
                { to, id, accepts: true },
                { onSuccess: () => onAccepted?.() },
              )
            }
          >
            {isAccepting ? 'Réponse…' : 'Accepter'}
          </Button>
        </div>
      )}
      <ErrorText className={styles.error}>{answer.error?.message}</ErrorText>
    </li>
  );
};
