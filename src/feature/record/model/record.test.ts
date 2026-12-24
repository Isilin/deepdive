import { expect, it } from 'vite-plus/test';

import { eventsOf, formatDuration } from './record.format';

import type { RecordEvent } from '@server/feature/record/record.schema';

it('says how long a dive lasted', () => {
  expect(formatDuration(-5)).toBe('0 s');
  expect(formatDuration(42_900)).toBe('42 s');
  expect(formatDuration(27 * 60_000)).toBe('27 min');
  expect(formatDuration(65 * 60_000)).toBe('1 h 05 min');
});

it('keeps the lines of one diver', () => {
  const event = (memberKey: number | null): RecordEvent => ({
    at: '2026-12-24T20:20:00Z',
    kind: 'coupe',
    actorName: 'Kern',
    isOwn: true,
    memberKey,
    memberName: 'Kern',
    programName: null,
    otherProgramName: null,
    value: null,
    roles: null,
  });
  const events = [event(null), event(1), event(2)];
  expect(eventsOf(events, null)).toHaveLength(3);
  expect(eventsOf(events, 2)).toEqual([event(2)]);
});
