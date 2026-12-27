import { sortRows, type Sort } from '@/utils/sort';
import { phaseOf, type DivePhase } from '@server/feature/dive/dive.rules';
import type { DiveSummary } from '@server/feature/dive/dive.schema';
import { DIVE_ROLES } from '@server/feature/diver/diver.rules';

const dateFormat = (year: boolean) =>
  new Intl.DateTimeFormat('fr-FR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    ...(year && { year: 'numeric' }),
    hour: '2-digit',
    minute: '2-digit',
  });
const THIS_YEAR = dateFormat(false);
const OTHER_YEAR = dateFormat(true);

/** In the player's own time zone; the year only when it is another one. */
export const formatDiveDate = (
  scheduledAt: string | null,
  now: Date = new Date(),
): string => {
  if (scheduledAt === null) {
    return 'Date à fixer';
  }
  const date = new Date(scheduledAt);
  return (
    date.getFullYear() === now.getFullYear() ? THIS_YEAR : OTHER_YEAR
  ).format(date);
};

/** `own`: Dreadcast id of who reads the list, for their own place. */
const columnsFor = (own?: string) => ({
  nom: ({ name }: DiveSummary) => name,
  date: ({ startedAt, scheduledAt }: DiveSummary) => {
    const at = startedAt ?? scheduledAt;
    return at && Date.parse(at);
  },
  equipe: ({ members }: DiveSummary) => members.length,
  poste: ({ members }: DiveSummary) => {
    const role = members.find(({ dreadcastId }) => dreadcastId === own)
      ?.roles[0];
    return role ? DIVE_ROLES.indexOf(role) : null;
  },
});
export type DiveColumn = keyof ReturnType<typeof columnsFor>;
export type DiveSort = Sort<DiveColumn>;
export const DIVE_COLUMN_KEYS = ['nom', 'date', 'equipe', 'poste'] as const;

/** A dive stays "to come" for a while: it may be under way. */
const UNDER_WAY_MS = 12 * 3_600_000;

/** "21:20", in the player's own time zone. */
const HOUR = new Intl.DateTimeFormat('fr-FR', {
  hour: '2-digit',
  minute: '2-digit',
});
export const formatHour = (timestamp: string): string =>
  HOUR.format(new Date(timestamp));

/**
 * Under way first. Then the soonest first, those without a date, and those
 * whose date went by; at last the closed ones, latest first. A sort orders
 * the dives inside each group.
 */
export const groupDives = (
  dives: ReadonlyArray<DiveSummary>,
  now: number,
  { sort, own }: { sort?: DiveSort; own?: string } = {},
): Array<{ title: string; dives: DiveSummary[] }> => {
  const end = ({ endedAt }: DiveSummary) => Date.parse(endedAt ?? '');
  const time = ({ scheduledAt }: DiveSummary) => Date.parse(scheduledAt ?? '');
  const inPhase = (phase: DivePhase) =>
    dives.filter((dive) => phaseOf(dive) === phase);
  const waiting = inPhase('preparation');
  const dated = waiting
    .filter(({ scheduledAt }) => scheduledAt !== null)
    .sort((a, b) => time(a) - time(b));
  const isPast = (dive: DiveSummary) => time(dive) + UNDER_WAY_MS < now;
  return [
    { title: 'En cours', dives: inPhase('live') },
    { title: 'À venir', dives: dated.filter((dive) => !isPast(dive)) },
    {
      title: 'Date à fixer',
      dives: waiting.filter(({ scheduledAt }) => scheduledAt === null),
    },
    { title: 'Jamais lancées', dives: dated.filter(isPast).reverse() },
    {
      title: 'Terminées',
      dives: inPhase('ended').sort((a, b) => end(b) - end(a)),
    },
  ]
    .filter((group) => group.dives.length > 0)
    .map((group) =>
      sort
        ? { ...group, dives: sortRows(group.dives, sort, columnsFor(own)) }
        : group,
    );
};
