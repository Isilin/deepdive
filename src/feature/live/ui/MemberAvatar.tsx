import { Avatar, PlayerAvatar } from '@/ui';
import type { LiveMember } from '@server/feature/live/live.schema';

/** Portrait of the persona, for those who may see it; else the player's. */
export const MemberAvatar = ({
  member: { name, persona, avatarUrl },
  size,
}: {
  member: LiveMember;
  size?: 'sm' | 'md';
}) =>
  avatarUrl ? (
    <Avatar name={persona ?? name} url={avatarUrl} size={size} />
  ) : (
    <PlayerAvatar name={name} size={size} />
  );
