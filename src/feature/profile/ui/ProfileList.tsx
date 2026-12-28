import { Link } from '@tanstack/react-router';
import { useState } from 'react';

import { toProfilePayload } from '../model/profile.draft';
import { useRemoveProfile, useSaveProfile } from '../services/profile.api';
import styles from './ProfileList.module.css';

import type { Diver } from '@/feature/diver';
import {
  buttonClass,
  ConfirmDialog,
  Panel,
  Tag,
  TextButton,
  textLinkClass,
} from '@/ui';
import Routes from '@/utils/routes';
import { storageUsed } from '@server/feature/dive/dive.rules';
import {
  DIVE_ROLE_LABELS,
  diverStorage,
  PROFILES_MAX,
  totalUba,
} from '@server/feature/diver/diver.rules';
import type { DiverProfile } from '@server/feature/diver/profile.schema';

interface ProfileListProps {
  dreadcastId: string;
  diver: Diver;
  profiles: ReadonlyArray<DiverProfile>;
}

/** The ways of diving of a player, the favorite first. */
export const ProfileList = ({
  dreadcastId,
  diver,
  profiles,
}: ProfileListProps) => {
  const save = useSaveProfile(dreadcastId);
  const remove = useRemoveProfile(dreadcastId);
  const [removed, setRemoved] = useState<DiverProfile | null>(null);

  return (
    <Panel
      title="Profils"
      action={
        profiles.length < PROFILES_MAX ? (
          <Link
            to={Routes.newProfile}
            params={{ dreadcastId }}
            className={buttonClass('secondary')}
          >
            Ajouter un profil
          </Link>
        ) : null
      }
    >
      <p className={styles.hint}>
        Un poste, un équipement et les programmes qui vont avec. Le favori est
        chargé dans chaque plongée, sauf si le poste prévu en appelle un autre.
      </p>
      {profiles.length === 0 ? (
        <p className={styles.empty}>Aucun profil pour l’instant.</p>
      ) : (
        <ul className={styles.list} aria-label="Profils">
          {profiles.map((profile) => {
            const { id, name, role, equipmentUba, isFavorite } = profile;
            const uba = { naturalUba: diver.naturalUba, equipmentUba };
            return (
              <li key={id} aria-label={name}>
                <span className={styles.name}>
                  <b>{name}</b>
                  {role ? <Tag>{DIVE_ROLE_LABELS[role]}</Tag> : null}
                  {isFavorite ? <Tag tone="success">Favori</Tag> : null}
                </span>
                <span className={styles.facts}>
                  UBA total {totalUba(uba)}, stockage{' '}
                  {storageUsed(profile.programs)} sur {diverStorage(uba)}
                </span>
                <span className={styles.actions}>
                  <Link
                    to={Routes.profile}
                    params={{ dreadcastId, profileId: id }}
                    className={textLinkClass}
                    aria-label={`Modifier ${name}`}
                  >
                    Modifier
                  </Link>
                  {isFavorite ? null : (
                    <TextButton
                      aria-label={`Mettre ${name} en favori`}
                      disabled={save.isPending}
                      onClick={() =>
                        save.mutate({
                          id,
                          payload: {
                            ...toProfilePayload(profile),
                            isFavorite: true,
                          },
                        })
                      }
                    >
                      Mettre en favori
                    </TextButton>
                  )}
                  <TextButton
                    aria-label={`Supprimer ${name}`}
                    onClick={() => {
                      remove.reset();
                      setRemoved(profile);
                    }}
                  >
                    Supprimer
                  </TextButton>
                </span>
              </li>
            );
          })}
        </ul>
      )}
      {save.error ? (
        <p className={styles.error} role="alert">
          {save.error.message}
        </p>
      ) : null}
      <ConfirmDialog
        open={removed !== null}
        onOpenChange={(open) => {
          if (!open) {
            setRemoved(null);
          }
        }}
        title={`Supprimer « ${removed?.name ?? ''} » ?`}
        confirmLabel="Supprimer"
        isDestructive
        pendingLabel="Suppression…"
        isPending={remove.isPending}
        error={remove.error?.message}
        onConfirm={() => {
          if (removed) {
            remove.mutate(removed.id, { onSuccess: () => setRemoved(null) });
          }
        }}
      >
        <p>
          Les plongées à venir qui le suivent prendront un autre profil.
          {removed?.isFavorite && profiles.length > 1
            ? ' Le plus ancien des autres devient le favori.'
            : null}
        </p>
      </ConfirmDialog>
    </Panel>
  );
};
