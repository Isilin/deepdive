import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';

import { isHandMade } from '../model/dive.team';
import { useChangeDive, type DiveMember } from '../services/dive.api';
import styles from './ProfileSelect.module.css';

import { diverQuery } from '@/feature/diver';
import { ChoiceSelect, ConfirmDialog, ErrorText, Tag } from '@/ui';
import { withDe } from '@/utils/text';
import { DIVE_ROLE_LABELS } from '@server/feature/diver/diver.rules';

interface ProfileSelectProps {
  diveId: string;
  member: DiveMember;
}

/** The profile a loadout comes from, for the diver and the operator. */
export const ProfileSelect = ({ diveId, member }: ProfileSelectProps) => {
  const { dreadcastId, name, profile, programs } = member;
  const { data: sheet } = useQuery(diverQuery(dreadcastId));
  const change = useChangeDive(diveId);
  /** Asked for, but it would undo a loadout made by hand. */
  const [asked, setAsked] = useState<string | null>(null);
  const profiles = sheet?.profiles ?? [];
  if (profiles.length === 0) {
    return null;
  }
  /** Asked for last, shown until the dive says so itself. */
  const chosen =
    change.isPending && change.variables.action === 'profile'
      ? change.variables.profileId
      : undefined;
  const current = profiles.find(({ id }) => id === profile?.id);
  const apply = (profileId: string) =>
    change.mutate(
      { action: 'profile', dreadcastId, profileId },
      { onSuccess: () => setAsked(null) },
    );

  return (
    <div className={styles.profile}>
      <label className={styles.field}>
        <span>Profil</span>
        <ChoiceSelect
          aria-label={`Profil ${withDe(name)}`}
          value={chosen ?? current?.id ?? ''}
          onChoose={(value) => {
            change.reset();
            if (isHandMade(programs, current)) {
              setAsked(value);
            } else {
              apply(value);
            }
          }}
        >
          {current ? null : (
            <option value="" disabled>
              Aucun
            </option>
          )}
          {profiles.map(({ id, name: label, role }) => (
            <option key={id} value={id}>
              {role ? `${label} (${DIVE_ROLE_LABELS[role]})` : label}
            </option>
          ))}
        </ChoiceSelect>
      </label>
      {profile && !profile.isFavorite ? (
        <Tag tone="warning">Profil non favori</Tag>
      ) : null}
      {change.error && asked === null ? (
        <ErrorText className={styles.error}>{change.error.message}</ErrorText>
      ) : null}
      <ConfirmDialog
        open={asked !== null}
        onOpenChange={(open) => {
          if (!open) {
            setAsked(null);
          }
        }}
        title="Remplacer le chargement ?"
        confirmLabel="Remplacer"
        pendingLabel="Chargement…"
        isPending={change.isPending}
        error={change.error?.message}
        onConfirm={() => {
          if (asked !== null) {
            apply(asked);
          }
        }}
      >
        <p>
          Les programmes de ce profil prendront la place de ceux qui ont été
          choisis à la main pour cette plongée.
        </p>
      </ConfirmDialog>
    </div>
  );
};
