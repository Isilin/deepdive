import { Link } from '@tanstack/react-router';

import { capacityOf } from '../model/dive.team';
import type { DiveMember } from '../services/dive.api';

import { textLinkClass } from '@/ui';
import Routes from '@/utils/routes';

/** A sheet without a profile: its storage leaves the equipment out. */
export const lacksEquipment = ({ diver, profile }: DiveMember): boolean =>
  diver !== null && profile === null && diver.equipmentUba === 0;

/** For the diver themself: what is missing, and where to write it. */
export const EquipmentNote = ({
  diveId,
  member,
}: {
  diveId: string;
  member: DiveMember;
}) => (
  <>
    Stockage {capacityOf(member).storage}, sans équipement.{' '}
    <Link
      to={Routes.newProfile}
      params={{ dreadcastId: member.dreadcastId }}
      search={{ plongee: diveId }}
      className={textLinkClass}
    >
      Ajouter mon équipement
    </Link>
  </>
);
