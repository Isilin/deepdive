import type { RecordEvent } from '@server/feature/record/record.schema';

/** "42 s", "27 min", "1 h 05 min". */
export const formatDuration = (milliseconds: number): string => {
  const seconds = Math.max(0, Math.floor(milliseconds / 1000));
  if (seconds < 60) {
    return `${seconds} s`;
  }
  const minutes = Math.floor(seconds / 60);
  const hours = Math.floor(minutes / 60);
  return hours === 0
    ? `${minutes} min`
    : `${hours} h ${String(minutes % 60).padStart(2, '0')} min`;
};

/** What happened to one member; null: to the whole team. */
export const eventsOf = (
  events: ReadonlyArray<RecordEvent>,
  memberKey: number | null,
): ReadonlyArray<RecordEvent> =>
  memberKey === null
    ? events
    : events.filter((event) => event.memberKey === memberKey);
