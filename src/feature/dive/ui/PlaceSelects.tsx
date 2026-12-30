import { useState } from 'react';

import { managesDive } from '../model/dive.team';
import {
  useChangeDive,
  type DiveDetail,
  type DiveMember,
} from '../services/dive.api';
import styles from './PlaceSelects.module.css';
import { heirsOf, SuccessorField } from './SuccessorField';

import { useAuthUser } from '@/feature/auth';
import { RoleSelects } from '@/feature/diver';
import { ConfirmDialog, ErrorText } from '@/ui';
import { isLeader } from '@server/feature/dive/dive.rules';
import type { DiveRole } from '@server/feature/diver/diver.rules';

interface PlaceSelectsProps {
  dive: DiveDetail;
  member: DiveMember;
}

/** The place of a member, and the lead. Changes at once. */
export const PlaceSelects = ({ dive, member }: PlaceSelectsProps) => {
  const user = useAuthUser();
  const change = useChangeDive(dive.id);
  /** Places that need an answer first. */
  const [asked, setAsked] = useState<DiveRole[] | null>(null);
  const [chosen, setChosen] = useState('');
  /**
   * What was just chosen, shown until the dive says so itself. One may choose
   * again meanwhile: the orders go one after the other.
   */
  const [saving, setSaving] = useState<{
    from: DiveMember;
    roles: DiveRole[];
  } | null>(null);
  const { dreadcastId, name, roles } = member;

  /** Who must take the lead that these places give up. */
  const heirs = (next: ReadonlyArray<DiveRole>) =>
    isLeader(next) ? [] : heirsOf(dive.members, member);
  /** These places would take the caller's own hand off the dive. */
  const resigns = (next: ReadonlyArray<DiveRole>) => {
    const own = dive.members.find(
      (other) => other.dreadcastId === user?.dreadcastId,
    );
    if (!own || dive.access.remove || !managesDive(own.roles)) {
      return false;
    }
    const after =
      own === member
        ? next
        : own.roles.filter((role) => role !== 'chef' || !isLeader(next));
    return !managesDive(after);
  };

  const close = () => {
    setAsked(null);
    setChosen('');
  };
  const setRoles = (
    next: DiveRole[],
    successor?: string,
    onSuccess?: () => void,
  ) =>
    change.mutate(
      { action: 'roles', dreadcastId, roles: next, successor },
      { onSuccess, onError: () => setSaving(null) },
    );

  const askedHeirs = asked ? heirs(asked) : [];
  const successor = askedHeirs.some((heir) => heir.dreadcastId === chosen)
    ? chosen
    : '';

  return (
    <>
      <RoleSelects
        name={name}
        roles={
          saving && (change.isPending || saving.from === member)
            ? saving.roles
            : roles
        }
        onChange={(next) => {
          change.reset();
          if (heirs(next).length > 0 || resigns(next)) {
            setAsked(next);
          } else {
            setSaving({ from: member, roles: next });
            setRoles(next);
          }
        }}
      />
      {change.error && !asked ? (
        <ErrorText className={styles.error}>{change.error.message}</ErrorText>
      ) : null}
      <ConfirmDialog
        open={asked !== null}
        onOpenChange={(open) => {
          if (!open) {
            close();
          }
        }}
        title={
          askedHeirs.length > 0
            ? 'Passer le rôle de chef'
            : 'Rendre les commandes ?'
        }
        confirmLabel={askedHeirs.length > 0 ? 'Passer le rôle' : 'Changer'}
        pendingLabel="Enregistrement…"
        fields={
          askedHeirs.length > 0 ? (
            <SuccessorField
              heirs={askedHeirs}
              value={successor}
              onChange={setChosen}
            />
          ) : null
        }
        isReady={askedHeirs.length === 0 || successor !== ''}
        isPending={change.isPending}
        error={change.error?.message}
        onConfirm={() => {
          if (asked) {
            setRoles(asked, successor || undefined, close);
          }
        }}
      >
        <p>
          {askedHeirs.length > 0
            ? 'La plongée garde un chef tant que quelqu’un peut l’être.'
            : null}{' '}
          {asked && resigns(asked)
            ? 'Vous ne pourrez plus organiser cette plongée.'
            : null}
        </p>
      </ConfirmDialog>
    </>
  );
};
