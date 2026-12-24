import { DIVE_ROLE_LABELS } from '@server/feature/diver/diver.rules';
import type { LiveEvent, LiveMember } from '@server/feature/live/live.schema';

const twoDigits = (value: number) => String(value).padStart(2, '0');

/** "15:48", then "1:02:03". */
export const formatElapsed = (milliseconds: number): string => {
  const seconds = Math.max(0, Math.floor(milliseconds / 1000));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor(seconds / 60) % 60;
  return `${hours > 0 ? `${hours}:` : ''}${twoDigits(minutes)}:${twoDigits(seconds % 60)}`;
};

export const formatRoles = ({ roles }: Pick<LiveMember, 'roles'>): string =>
  roles.length > 0
    ? roles.map((role) => DIVE_ROLE_LABELS[role]).join(', ')
    : 'Sans poste';

export interface JournalLine {
  text: string;
  /** Wounds that leave little: 2 PV, then 1 and 0. */
  tone?: 'warning' | 'danger';
}

/** A line of the journal, as one would say it over the voice channel. */
export const journalLine = (event: LiveEvent): JournalLine => {
  const { actorName, value } = event;
  const member = event.memberName ?? 'un plongeur';
  const program = event.programName ?? 'un programme';
  const isOwn = event.actorId !== null && event.actorId === event.memberId;
  const forMember = isOwn ? '' : ` pour ${member}`;
  const noted = isOwn ? '' : `, noté par ${actorName}`;

  switch (event.kind) {
    case 'debut':
      return { text: `${actorName} lance la plongée` };
    case 'blessure':
      return {
        text: `${member} tombe à ${value} PV${noted}`,
        tone: (value ?? 0) <= 1 ? 'danger' : 'warning',
      };
    case 'soin':
      return { text: `${member} remonte à ${value} PV${noted}` };
    case 'active':
      return {
        text: `${actorName} active ${program}${value === null ? '' : ` avec ${value} CPU`}${forMember}`,
      };
    case 'coupe':
      return { text: `${actorName} coupe ${program}${forMember}` };
    case 'echange':
      return {
        text: event.otherProgramName
          ? `${actorName} échange ${event.otherProgramName} contre ${program}${forMember}`
          : `${actorName} embarque ${program}${forMember}`,
      };
    case 'poste':
      return {
        text: `${actorName} change les postes de ${member}\u00A0: ${formatRoles({ roles: event.roles ?? [] })}`,
      };
  }
};
