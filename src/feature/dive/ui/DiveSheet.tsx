import { useNavigate } from '@tanstack/react-router';
import { useState } from 'react';

import { formatDiveDate } from '../model/dive.format';
import { teamAlerts } from '../model/dive.team';
import {
  useChangeDive,
  useDeleteDive,
  useRemoveMember,
  type DiveDetail,
} from '../services/dive.api';
import styles from './DiveSheet.module.css';
import { MemberCard } from './MemberCard';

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
            <p>Ajoutez un plongeur, ou chargez une équipe type.</p>
          </StatePanel>
        )}
      </div>
      <div className={styles.tools}>
        <TeamPanel dive={dive} />
        <EndPanel dive={dive} ownId={members.find(isOwn)?.dreadcastId} />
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
const TeamPanel = ({ dive }: { dive: DiveDetail }) => {
  const change = useChangeDive(dive.id);
  const canSave = dive.members.length > 0;
  if (!dive.access.manage && !canSave) {
    return null;
  }

  return (
    <Panel title="Composer l’équipe">
      <div className={styles.fields}>
        {dive.access.manage ? (
          <>
            <PlayerPicker
              label="Ajouter un plongeur"
              hint="Il verra la plongée aussitôt, avec ses postes habituels."
              excluded={dive.members.map(({ dreadcastId }) => dreadcastId)}
              onPick={({ dreadcastId }) =>
                change.mutate({ action: 'add', dreadcastId })
              }
            />
            <CrewLoader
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
const EndPanel = ({ dive, ownId }: { dive: DiveDetail; ownId?: string }) => {
  const navigate = useNavigate();
  const leave = useRemoveMember(dive.id);
  const remove = useDeleteDive(dive.id);
  const [asking, setAsking] = useState<'leave' | 'delete' | null>(null);
  const isLeaving = asking === 'leave';
  const action = isLeaving ? leave : remove;
  const isCreator = dive.access.remove;

  const ask = (what: 'leave' | 'delete') => {
    leave.reset();
    remove.reset();
    setAsking(what);
  };
  const confirm = () => {
    const goBack = () => void navigate({ to: Routes.dives, replace: true });
    if (!isLeaving) {
      remove.mutate(undefined, { onSuccess: goBack });
    } else if (ownId !== undefined) {
      // The creator still runs the dive from outside the team.
      leave.mutate(ownId, {
        onSuccess: isCreator ? () => setAsking(null) : goBack,
      });
    }
  };

  if (ownId === undefined && !isCreator) {
    return null;
  }
  return (
    <div className={styles.end}>
      {ownId === undefined ? null : (
        <Button onClick={() => ask('leave')}>Quitter l’équipe</Button>
      )}
      {isCreator ? (
        <Button onClick={() => ask('delete')}>Supprimer la plongée</Button>
      ) : null}
      <ConfirmDialog
        open={asking !== null}
        onOpenChange={(open) => {
          if (!open) {
            setAsking(null);
          }
        }}
        title={isLeaving ? 'Quitter l’équipe ?' : `Supprimer ${dive.name} ?`}
        confirmLabel={isLeaving ? 'Quitter' : 'Supprimer'}
        pendingLabel={isLeaving ? 'Départ…' : 'Suppression…'}
        isPending={action.isPending}
        error={action.error?.message}
        onConfirm={confirm}
      >
        {isLeaving ? (
          <p>
            Votre chargement sera perdu.{' '}
            {isCreator
              ? 'Vous pourrez toujours organiser la plongée.'
              : 'Vous ne verrez plus cette plongée, sauf si l’on vous y remet.'}
          </p>
        ) : (
          <p>
            La plongée, son équipe et ses chargements disparaissent pour tout le
            monde. Rien ne permet de les récupérer.
          </p>
        )}
      </ConfirmDialog>
    </div>
  );
};
