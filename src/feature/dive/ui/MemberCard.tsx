import { Link } from '@tanstack/react-router';
import { useState } from 'react';

import { diverName } from '../model/dive.format';
import { isOperator } from '../model/dive.team';
import {
  useRemoveMember,
  type DiveDetail,
  type DiveMember,
} from '../services/dive.api';
import { Loadout } from './Loadout';
import styles from './MemberCard.module.css';
import { PlaceSelects } from './PlaceSelects';

import { Avatar, buttonClass, ConfirmDialog, Tag, TextButton } from '@/ui';
import Routes from '@/utils/routes';
import { DIVE_ROLE_LABELS } from '@server/feature/diver/diver.rules';

interface MemberCardProps {
  dive: DiveDetail;
  member: DiveMember;
  isOwn: boolean;
}

/** A member of the team: who they are, their places, what they take along. */
export const MemberCard = ({ dive, member, isOwn }: MemberCardProps) => {
  const { dreadcastId, roles, diver } = member;
  const name = diverName(member);
  const canLoad = isOwn || dive.access.loadAll;

  return (
    <li className={styles.card} aria-label={name}>
      <div className={styles.header}>
        <Avatar name={name} url={diver?.avatarUrl ?? null} />
        <span className={styles.identity}>
          <h2>
            {diver ? (
              <Link to={Routes.diver} params={{ dreadcastId }}>
                {name}
              </Link>
            ) : (
              name
            )}
          </h2>
          <span className={styles.player}>
            {diver ? member.name : 'Pas encore de fiche'}
            {isOwn ? ' (vous)' : ''}
          </span>
        </span>
        {dive.access.manage ? (
          <Places dive={dive} member={member} isOwn={isOwn} />
        ) : (
          <span className={styles.roles}>
            {roles.length > 0 ? (
              roles.map((role) => (
                <Tag key={role}>{DIVE_ROLE_LABELS[role]}</Tag>
              ))
            ) : (
              <Tag>Sans poste</Tag>
            )}
          </span>
        )}
      </div>
      {isOperator(roles) ? (
        <p className={styles.operator}>
          Hors de la Matrice : aucun programme à embarquer.
        </p>
      ) : (
        <>
          <Loadout diveId={dive.id} member={member} canLoad={canLoad} />
          {canLoad ? (
            <Link
              to={Routes.loadout}
              params={{ id: dive.id, dreadcastId }}
              className={buttonClass('secondary', styles.choose)}
            >
              Choisir les programmes
            </Link>
          ) : null}
        </>
      )}
    </li>
  );
};

/** Places and removal, for those who run the dive. */
const Places = ({ dive, member, isOwn }: MemberCardProps) => {
  const remove = useRemoveMember(dive.id);
  const [isRemoving, setIsRemoving] = useState(false);
  const name = diverName(member);

  return (
    <div className={styles.places}>
      <PlaceSelects
        diveId={dive.id}
        dreadcastId={member.dreadcastId}
        name={name}
        roles={member.roles}
        isOwnHand={isOwn && !dive.access.remove}
      />
      {/* One leaves from the team panel. */}
      {isOwn ? null : (
        <TextButton
          aria-label={`Retirer ${name} de l’équipe`}
          onClick={() => {
            remove.reset();
            setIsRemoving(true);
          }}
        >
          Retirer
        </TextButton>
      )}
      <ConfirmDialog
        open={isRemoving}
        onOpenChange={setIsRemoving}
        title={`Retirer ${name} ?`}
        confirmLabel="Retirer"
        pendingLabel="Retrait…"
        isPending={remove.isPending}
        error={remove.error?.message}
        onConfirm={() =>
          remove.mutate(member.dreadcastId, {
            onSuccess: () => setIsRemoving(false),
          })
        }
      >
        <p>{name} ne verra plus cette plongée, et son chargement sera perdu.</p>
      </ConfirmDialog>
    </div>
  );
};
