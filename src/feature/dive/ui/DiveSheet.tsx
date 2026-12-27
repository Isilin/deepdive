import { useNavigate } from '@tanstack/react-router';
import { useState } from 'react';

import { formatDiveDate } from '../model/dive.format';
import { teamAlerts } from '../model/dive.team';
import {
  useChangeDive,
  useDeleteDive,
  type DiveDetail,
  type DiveMember,
} from '../services/dive.api';
import styles from './DiveSheet.module.css';
import { Guests } from './Guests';
import { MemberCard } from './MemberCard';
import { ObservationPanel } from './Observation';
import { RemovalDialog } from './RemovalDialog';

import { useAuthUser } from '@/feature/auth';
import { CrewLoader, CrewSaver } from '@/feature/crew';
import { PlayerPicker } from '@/feature/diver';
import { Button, ConfirmDialog, Facts, Panel, StatePanel } from '@/ui';
import Routes from '@/utils/routes';

/** A dive being prepared: its briefing, its team, what each takes along. */
export const DiveSheet = ({ dive }: { dive: DiveDetail }) => {
  const user = useAuthUser();
  const isOwn = ({ dreadcastId }: { dreadcastId: string }) =>
    dreadcastId === user?.dreadcastId;
  // One's own card first, the others in the order they joined.
  const members = [
    ...dive.members.filter(isOwn),
    ...dive.members.filter((member) => !isOwn(member)),
  ];

  return (
    <div className={styles.sheet}>
      <div className={styles.info}>
        <Briefing dive={dive} />
      </div>
      <div className={styles.team}>
        {members.length > 0 ? (
          <ul className={styles.members} aria-label="Équipe">
            {members.map((member) => (
              <MemberCard
                key={member.dreadcastId}
                dive={dive}
                member={member}
                isOwn={isOwn(member)}
              />
            ))}
          </ul>
        ) : (
          <StatePanel title="Personne dans l’équipe">
            <p>Invitez un plongeur, ou chargez une équipe.</p>
          </StatePanel>
        )}
      </div>
      <div className={styles.tools}>
        <TeamPanel dive={dive} isMember={members.some(isOwn)} />
        <ObservationPanel dive={dive} />
        <EndPanel dive={dive} own={members.find(isOwn)} />
      </div>
    </div>
  );
};

const Briefing = ({ dive }: { dive: DiveDetail }) => {
  const alerts = teamAlerts(dive.members);
  return (
    <Panel title="Briefing">
      <Facts
        items={[
          { label: 'Prévue', value: formatDiveDate(dive.scheduledAt) },
          ...(dive.creator
            ? [{ label: 'Créée par', value: dive.creator.name }]
            : []),
        ]}
      />
      {dive.objective ? (
        <p className={styles.objective}>{dive.objective}</p>
      ) : null}
      {dive.briefing ? (
        <p className={styles.briefing}>{dive.briefing}</p>
      ) : null}
      {dive.objective || dive.briefing ? null : (
        <p className={styles.muted}>Ni objectif ni briefing pour l’instant.</p>
      )}
      {alerts.length > 0 ? (
        <ul className={styles.alerts} aria-label="À vérifier">
          {alerts.map((alert) => (
            <li key={alert}>{alert}</li>
          ))}
        </ul>
      ) : null}
    </Panel>
  );
};

/** Who joins the team, and keeping it for the next dives. */
const TeamPanel = ({
  dive,
  isMember,
}: {
  dive: DiveDetail;
  isMember: boolean;
}) => {
  const change = useChangeDive(dive.id);
  const canSave = dive.members.length > 0 && (isMember || dive.access.manage);
  if (!dive.access.manage && !canSave) {
    return null;
  }

  return (
    <Panel title="Composer l’équipe">
      <div className={styles.fields}>
        {dive.access.manage ? (
          <>
            <PlayerPicker
              label="Inviter un plongeur"
              hint="Il entre dans l’équipe quand il accepte, au poste de son profil favori."
              excluded={[...dive.members, ...dive.guests].map(
                ({ dreadcastId }) => dreadcastId,
              )}
              onPick={({ dreadcastId }) =>
                change.mutate({ action: 'add', dreadcastId })
              }
            />
            <Guests dive={dive} />
            <CrewLoader
              present={dive.members.map(({ dreadcastId }) => dreadcastId)}
              disabled={change.isPending}
              onLoad={(crewId) => change.mutate({ action: 'crew', crewId })}
            />
          </>
        ) : null}
        {change.error ? (
          <p className={styles.error} role="alert">
            {change.error.message}
          </p>
        ) : null}
        {canSave ? <CrewSaver members={dive.members} /> : null}
      </div>
    </Panel>
  );
};

/** Leaving the team, and deleting the dive. */
const EndPanel = ({ dive, own }: { dive: DiveDetail; own?: DiveMember }) => {
  const navigate = useNavigate();
  const remove = useDeleteDive(dive.id);
  const [asking, setAsking] = useState<'leave' | 'delete' | null>(null);
  const isCreator = dive.access.remove;
  const goBack = () => void navigate({ to: Routes.dives, replace: true });
  const close = (open: boolean) => {
    if (!open) {
      setAsking(null);
    }
  };

  if (!own && !isCreator) {
    return null;
  }
  return (
    <div className={styles.end}>
      {own ? (
        <Button onClick={() => setAsking('leave')}>Quitter l’équipe</Button>
      ) : null}
      {isCreator ? (
        <Button
          onClick={() => {
            remove.reset();
            setAsking('delete');
          }}
        >
          Supprimer la plongée
        </Button>
      ) : null}
      <RemovalDialog
        dive={dive}
        member={own}
        open={asking === 'leave'}
        onOpenChange={close}
        title="Quitter l’équipe ?"
        confirmLabel="Quitter"
        pendingLabel="Départ…"
        // The creator still runs the dive from outside the team.
        onRemoved={isCreator ? undefined : goBack}
      >
        <p>
          Votre chargement sera perdu.{' '}
          {isCreator
            ? 'Vous pourrez toujours organiser la plongée.'
            : 'Vous ne verrez plus cette plongée, sauf si l’on vous y invite de nouveau.'}
        </p>
      </RemovalDialog>
      <ConfirmDialog
        open={asking === 'delete'}
        onOpenChange={close}
        title={`Supprimer ${dive.name} ?`}
        confirmLabel="Supprimer"
        pendingLabel="Suppression…"
        isPending={remove.isPending}
        error={remove.error?.message}
        onConfirm={() => remove.mutate(undefined, { onSuccess: goBack })}
      >
        <p>
          La plongée, son équipe et ses chargements disparaissent pour tout le
          monde. Rien ne permet de les récupérer.
        </p>
      </ConfirmDialog>
    </div>
  );
};
