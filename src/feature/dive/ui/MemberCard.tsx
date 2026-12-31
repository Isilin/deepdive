import { Link } from '@tanstack/react-router';
import { useState } from 'react';

import {
  capacityOf,
  isOperator,
  isUnready,
  memberGaps,
} from '../model/dive.team';
import type { DiveDetail, DiveMember } from '../services/dive.api';
import { EquipmentNote, lacksEquipment } from './EquipmentNote';
import { Loadout } from './Loadout';
import styles from './MemberCard.module.css';
import { PlaceSelects } from './PlaceSelects';
import { ProfileSelect } from './ProfileSelect';
import { RemovalDialog } from './RemovalDialog';
import { memberCardId } from './Roster';

import {
  buttonClass,
  Note,
  PlayerAvatar,
  SheetLink,
  Tag,
  TextButton,
} from '@/ui';
import Routes from '@/utils/routes';
import { DIVE_ROLE_LABELS } from '@server/feature/diver/diver.rules';

const takeFocus = (element: HTMLElement | null) =>
  element?.focus({ preventScroll: true });

interface MemberCardProps {
  dive: DiveDetail;
  member: DiveMember;
  isOwn: boolean;
}

/** A member of the team: who they are, their places, what they take along. */
export const MemberCard = ({ dive, member, isOwn }: MemberCardProps) => {
  const { dreadcastId, name, roles, diver } = member;
  const canLoad = isOwn || dive.access.loadAll;
  // Someone else who is ready asks for nothing. Not looked at again: a card
  // must not fold under the hand that fills it.
  const [fold, setFold] = useState<'folded' | 'unfolded' | null>(() =>
    !isOwn && memberGaps(member).length === 0 ? 'folded' : null,
  );

  return (
    <li
      id={memberCardId(dreadcastId)}
      // The roster leads here.
      tabIndex={-1}
      className={styles.card}
      aria-label={name}
    >
      <div className={styles.header}>
        <PlayerAvatar name={name} />
        <span className={styles.identity}>
          <h2>
            <SheetLink diver={dreadcastId}>{name}</SheetLink>
            {isOwn ? <span className={styles.you}> (vous)</span> : null}
          </h2>
          {diver ? null : (
            <span className={styles.player}>Pas encore de fiche</span>
          )}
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
      ) : fold === 'folded' ? (
        <p className={styles.folded}>
          <span>{loadoutLine(member)}</span>
          <TextButton
            aria-label={`Voir le chargement de ${name}`}
            aria-expanded={false}
            onClick={() => setFold('unfolded')}
          >
            Voir le chargement
          </TextButton>
        </p>
      ) : (
        <div
          // The button that opened it is gone.
          tabIndex={-1}
          ref={fold === 'unfolded' ? takeFocus : undefined}
        >
          {canLoad ? <ProfileSelect diveId={dive.id} member={member} /> : null}
          {isOwn && lacksEquipment(member) && !isUnready(member) ? (
            <Note className={styles.equipment}>
              <EquipmentNote diveId={dive.id} member={member} />
            </Note>
          ) : null}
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
        </div>
      )}
    </li>
  );
};

/** "3 embarqués, 1 stocké, stockage 3 sur 5". */
const loadoutLine = (member: DiveMember): string => {
  const { used, storage } = capacityOf(member);
  const count = (location: 'embarque' | 'stocke', word: string) => {
    const { length } = member.programs.filter(
      (program) => program.location === location,
    );
    return length === 0 ? null : `${length} ${word}${length > 1 ? 's' : ''}`;
  };
  return [
    count('embarque', 'embarqué'),
    count('stocke', 'stocké'),
    `stockage ${used}${storage === null ? '' : ` sur ${storage}`}`,
  ]
    .filter((part) => part !== null)
    .join(', ');
};

/** Places and removal, for those who run the dive. */
const Places = ({ dive, member, isOwn }: MemberCardProps) => {
  const [isRemoving, setIsRemoving] = useState(false);
  const { name } = member;

  return (
    <div className={styles.places}>
      <PlaceSelects dive={dive} member={member} />
      {/* One leaves from the team panel. */}
      {isOwn ? null : (
        <TextButton
          data-act="remove-member"
          aria-label={`Retirer ${name} de l’équipe`}
          onClick={() => setIsRemoving(true)}
        >
          Retirer
        </TextButton>
      )}
      <RemovalDialog
        dive={dive}
        member={member}
        open={isRemoving}
        onOpenChange={setIsRemoving}
        title={`Retirer ${name} ?`}
        confirmLabel="Retirer"
        pendingLabel="Retrait…"
      >
        <p>{name} ne verra plus cette plongée, et son chargement sera perdu.</p>
      </RemovalDialog>
    </div>
  );
};
