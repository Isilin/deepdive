import { withDe } from '@/utils/text';
import { DIVE_ROLE_LABELS } from '@server/feature/diver/diver.rules';
import type { LiveEvent, LiveMember } from '@server/feature/live/live.schema';
import type { RecordEvent } from '@server/feature/record/record.schema';

const twoDigits = (value: number) => String(value).padStart(2, '0');

/** "15:48", then "1:02:03". */
export const formatElapsed = (milliseconds: number): string => {
  const seconds = Math.max(0, Math.floor(milliseconds / 1000));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor(seconds / 60) % 60;
  return `${hours > 0 ? `${hours}:` : ''}${twoDigits(minutes)}:${twoDigits(seconds % 60)}`;
};

const DAY_MS = 24 * 3_600_000;

/**
 * The last time it was this hour ("21:20"), in the player's own time zone:
 * a dive started before midnight was started yesterday. null when it is not
 * an hour.
 */
export const startFrom = (hour: string, now: number): number | null => {
  const [hours, minutes] = hour.split(':').map(Number);
  if (hour === '' || hours === undefined || minutes === undefined) {
    return null;
  }
  const start = new Date(now).setHours(hours, minutes, 0, 0);
  if (Number.isNaN(start)) {
    return null;
  }
  return start > now ? start - DAY_MS : start;
};

export const formatRoles = ({ roles }: Pick<LiveMember, 'roles'>): string =>
  roles.length > 0
    ? roles.map((role) => DIVE_ROLE_LABELS[role]).join(', ')
    : 'Sans poste';

/** Known in the Matrix by their persona, for those who may read it. */
export const shownName = ({
  name,
  persona,
}: Pick<LiveMember, 'name' | 'persona'>): string => persona ?? name;

/**
 * The journal of who reads the personas: both names, as on the panels. One's
 * own lines keep the name the team says.
 */
export const withPersonas = (
  event: LiveEvent,
  members: ReadonlyArray<Pick<LiveMember, 'dreadcastId' | 'name' | 'persona'>>,
  readerId: string | undefined,
): LiveEvent => {
  const both = (id: string | null, name: string) => {
    const persona =
      id !== null && id !== readerId
        ? members.find(({ dreadcastId }) => dreadcastId === id)?.persona
        : null;
    return persona ? `${persona} (${name})` : name;
  };
  return {
    ...event,
    actorName: both(event.actorId, event.actorName),
    memberName: event.memberName && both(event.memberId, event.memberName),
  };
};

export interface JournalLine {
  text: string;
  /** Wounds that leave little: 2 PV, then 1 and 0. */
  tone?: 'warning' | 'danger';
}

/** The live journal knows who acted by id, a record only that they did. */
export const isOwnEvent = ({ actorId, memberId }: LiveEvent): boolean =>
  actorId !== null && actorId === memberId;

/** A line of the journal, as one would say it over the voice channel. */
export const journalLine = (
  event: Omit<RecordEvent, 'at' | 'memberKey'>,
): JournalLine => {
  const { actorName, value, isOwn } = event;
  const member = event.memberName ?? 'un plongeur';
  const program = event.programName ?? 'un programme';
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
        text: `${actorName} change les postes ${withDe(member)}\u00A0: ${formatRoles({ roles: event.roles ?? [] })}`,
      };
    case 'fin':
      return { text: `${actorName} clôture la plongée` };
    case 'reprise':
      return { text: `${actorName} rouvre la plongée` };
    case 'arrivee':
      return {
        text: isOwn
          ? `${member} rejoint la plongée`
          : `${actorName} ajoute ${member} à l’équipe`,
      };
    case 'depart':
      return {
        text: isOwn
          ? `${member} quitte la plongée`
          : `${actorName} retire ${member} de l’équipe`,
      };
    case 'stocke':
      return {
        text: `${actorName} ajoute ${program} ${isOwn ? 'à ses stockés' : `aux stockés ${withDe(member)}`}`,
      };
    case 'retrait':
      return {
        text: `${actorName} retire ${program} ${isOwn ? 'de son chargement' : `du chargement ${withDe(member)}`}`,
      };
    case 'heure':
      return {
        text: `${actorName} corrige l’heure de début${
          value
            ? `\u00A0: ${Math.abs(value)} min plus ${value > 0 ? 'tôt' : 'tard'}`
            : ''
        }`,
      };
  }
};
