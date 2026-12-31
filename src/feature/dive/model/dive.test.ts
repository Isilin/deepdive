import { describe, expect, it } from 'vite-plus/test';

import {
  checkDiveDraft,
  isPastDate,
  toDiveDraft,
  toLocalInput,
} from './dive.draft';
import { formatDiveDate, groupDives, type DiveSort } from './dive.format';
import {
  isHandMade,
  launchAlerts,
  memberGaps,
  placesToFill,
  programAlerts,
  teamAlerts,
} from './dive.team';

import type {
  DiveDetail,
  DiveMember,
  DiveProgram,
  DiveSummary,
} from '@server/feature/dive/dive.schema';

const summary = (id: string, scheduledAt: string | null): DiveSummary => ({
  id,
  name: id,
  scheduledAt,
  startedAt: null,
  endedAt: null,
  outcome: null,
  isOwn: true,
  isObserved: false,
  isCreator: false,
  objective: '',
  members: [],
});

const program = (change: Partial<DiveProgram> = {}): DiveProgram => ({
  id: 'p',
  location: 'embarque',
  name: 'Lame',
  type: 'Killer',
  versionLabel: 'V1',
  class: 2,
  classMin: null,
  classMax: null,
  variableCpu: false,
  scope: null,
  validated: true,
  usable: true,
  readable: true,
  ...change,
});

const member = (change: Partial<DiveMember> = {}): DiveMember => ({
  dreadcastId: '10001',
  name: 'Alice',
  roles: ['soutien'],
  // Storage 3, CPU 1.
  diver: { naturalUba: 150, equipmentUba: 0 },
  profile: null,
  programs: [],
  ...change,
});

describe('isHandMade', () => {
  const profile = (programs: DiveProgram[]) => ({
    id: 'x',
    name: 'Appui',
    role: null,
    equipmentUba: 0,
    isFavorite: true,
    programs,
  });

  it('compares the loadout with its profile', () => {
    const blade = program({ id: 'a' });
    const shield = program({ id: 'b', location: 'stocke' });
    expect(isHandMade([shield, blade], profile([blade, shield]))).toBe(false);
    expect(isHandMade([blade], profile([blade, shield]))).toBe(true);
    expect(
      isHandMade([{ ...blade, location: 'stocke' }], profile([blade])),
    ).toBe(true);
    // Never came along: its author took it back.
    const gone = program({ id: 'c', usable: false });
    expect(isHandMade([blade], profile([blade, gone]))).toBe(false);
  });

  it('counts any program without a profile', () => {
    expect(isHandMade([], undefined)).toBe(false);
    expect(isHandMade([program()], undefined)).toBe(true);
  });
});

describe('dates', () => {
  it('go to the field and back', () => {
    const at = '2027-01-02T20:30:00.000Z';
    const result = checkDiveDraft({
      ...toDiveDraft(),
      name: 'Test',
      date: toLocalInput(at),
    });
    expect(result).toMatchObject({ payload: { scheduledAt: at } });
  });

  it('may be left out', () => {
    expect(checkDiveDraft({ ...toDiveDraft(), name: ' Test ' })).toEqual({
      payload: { name: 'Test', objective: '', briefing: '', scheduledAt: null },
    });
    expect(formatDiveDate(null)).toBe('Date à fixer');
  });

  it('show the year when it is another one', () => {
    const now = new Date('2026-12-24T12:00:00Z');
    expect(formatDiveDate('2026-12-26T12:00:00Z', now)).toMatch(
      /^samedi 26 décembre à/,
    );
    expect(formatDiveDate('2027-01-02T12:00:00Z', now)).toContain('2027');
  });
});

it('refuses a dive without a name', () => {
  expect(checkDiveDraft(toDiveDraft())).toMatchObject({
    errors: { name: 'Nommez la plongée.' },
  });
});

it('sorts the dives by when they happen', () => {
  const now = Date.parse('2026-12-24T20:00:00Z');
  const groups = groupDives(
    [
      summary('older', '2026-12-01T20:00:00Z'),
      summary('undated', null),
      summary('later', '2027-01-02T20:00:00Z'),
      summary('past', '2026-12-20T20:00:00Z'),
      summary('under way', '2026-12-24T18:00:00Z'),
    ],
    now,
  );
  expect(
    groups.map(({ title, dives }) => [title, dives.map(({ id }) => id)]),
  ).toEqual([
    ['À venir', ['under way', 'later']],
    ['Date à fixer', ['undated']],
    ['Jamais lancées', ['past', 'older']],
  ]);
  expect(groupDives([], now)).toEqual([]);
  // Launched, whatever its date said.
  const live = { ...summary('live', null), startedAt: '2026-12-24T19:00:00Z' };
  expect(groupDives([live], now)).toEqual([
    { title: 'En cours', dives: [live] },
  ]);
  const ended = (id: string, endedAt: string) => ({
    ...summary(id, null),
    startedAt: '2026-12-01T19:00:00Z',
    endedAt,
  });
  const first = ended('first', '2026-12-01T20:00:00Z');
  const last = ended('last', '2026-12-02T20:00:00Z');
  expect(groupDives([first, last, live], now)).toEqual([
    { title: 'En cours', dives: [live] },
    { title: 'Terminées', dives: [last, first] },
  ]);
});

it('sorts the dives inside their groups', () => {
  const now = Date.parse('2026-12-24T20:00:00Z');
  const ids = (sort: DiveSort) =>
    groupDives(
      [
        summary('b', null),
        summary('c', '2027-01-02T20:00:00Z'),
        summary('a', '2027-02-02T20:00:00Z'),
        {
          ...summary('d', '2027-03-02T20:00:00Z'),
          members: [{ dreadcastId: '10001', name: 'Alice', roles: ['chef'] }],
        },
      ],
      now,
      { sort, own: '10001' },
    ).map(({ dives }) => dives.map(({ id }) => id).join(''));
  expect(ids('nom')).toEqual(['acd', 'b']);
  expect(ids('-date')).toEqual(['dac', 'b']);
  expect(ids('-equipe')).toEqual(['dca', 'b']);
  // Those without a place come last both ways.
  expect(ids('poste')).toEqual(['dca', 'b']);
  expect(ids('-poste')).toEqual(['dca', 'b']);
});

describe('memberGaps', () => {
  it('says in short what a diver lacks', () => {
    expect(memberGaps(member({ roles: [], diver: null }))).toEqual([
      'sans poste',
      'pas de fiche',
      'aucun programme embarqué',
    ]);
    expect(
      memberGaps(
        member({ programs: [program({ class: 1 }), program({ class: 3 })] }),
      ),
    ).toEqual(['dépasse de 1 classe', 'CPU trop faible pour Lame']);
  });

  it('finds nothing for who is ready, nor for an operator', () => {
    expect(memberGaps(member({ programs: [program({ class: 1 })] }))).toEqual(
      [],
    );
    expect(memberGaps(member({ roles: ['operateur'], diver: null }))).toEqual(
      [],
    );
  });
});

describe('placesToFill', () => {
  it('asks for an operator and a leader until there are', () => {
    expect(placesToFill([member()])).toHaveLength(2);
    expect(
      placesToFill([
        member({ roles: ['operateur'] }),
        member({ roles: ['chef', 'soutien'] }),
      ]),
    ).toEqual([]);
  });
});

describe('alerts', () => {
  it('name the missing places, storages exceeded and missing sheets', () => {
    expect(
      teamAlerts([
        member({ programs: [program(), program({ id: 'q', name: 'Masse' })] }),
        member({ name: 'Bob', roles: [], diver: null }),
      ]),
    ).toEqual([
      'Aucun opérateur : personne ne pourra échanger de programme en plongée.',
      'Aucun chef de plongée.',
      'Bob n’a pas de poste.',
      'Bob n’a pas de fiche : stockage inconnu.',
      'Bob n’embarque aucun programme.',
      'Alice dépasse son stockage de 1 classe.',
      'Alice n’a pas assez de CPU pour Lame, Masse.',
    ]);
  });

  it('name an empty implant, and a program no CPU can start', () => {
    const team = [
      member({ roles: ['operateur'], diver: null }),
      member({
        dreadcastId: '10002',
        roles: ['chef', 'soutien'],
        programs: [program({ name: 'Lourd', class: 9 })],
      }),
      member({
        dreadcastId: '10003',
        name: 'Bob',
        roles: ['offensif'],
        programs: [program({ location: 'stocke', class: 9 })],
      }),
    ];
    expect(teamAlerts(team)).toEqual([
      'Bob n’embarque aucun programme.',
      expect.stringMatching(/^Alice dépasse son stockage/),
      'Alice n’a pas assez de CPU pour Lourd.',
    ]);
  });

  it('stay quiet for a team that is ready', () => {
    expect(
      teamAlerts([
        member({ roles: ['chef'], programs: [program({ class: 1 })] }),
        member({ roles: ['operateur'], diver: null }),
      ]),
    ).toEqual([]);
  });

  it('warn that the launch ends the invitations nobody answered', () => {
    const guest = (
      name: string,
      change: Partial<DiveDetail['guests'][number]> = {},
    ) => ({
      dreadcastId: name,
      name,
      roles: [],
      isObserver: false,
      status: 'pending' as const,
      ...change,
    });
    const dive = {
      members: [
        member({ roles: ['chef'], programs: [program({ class: 1 })] }),
        member({ roles: ['operateur'], diver: null }),
      ],
      lateJoin: false,
      guests: [
        guest('Nova'),
        // They may still accept once it has started.
        guest('Vera', { isObserver: true }),
        guest('Kern', { status: 'declined' }),
      ],
    };
    expect(launchAlerts(dive)).toEqual([
      'Nova n’a pas répondu : son invitation expirera.',
    ]);
    expect(
      launchAlerts({ ...dive, guests: [guest('Nova'), guest('Iris')] }),
    ).toEqual(['Nova, Iris n’ont pas répondu : leurs invitations expireront.']);
    expect(launchAlerts({ ...dive, lateJoin: true })).toEqual([]);
  });

  it('flag a program the diver could never start', () => {
    expect(programAlerts(program(), 1)).toEqual(['CPU insuffisant']);
    expect(programAlerts(program({ variableCpu: true }), 1)).toEqual([]);
    expect(programAlerts(program(), null)).toEqual([]);
    expect(
      programAlerts(program({ validated: false, usable: false }), 4),
    ).toEqual(['Repris par son auteur', 'Non validé']);
  });
});

it('notices a date behind us, not a missing one', () => {
  const now = new Date('2026-12-31T12:00').getTime();
  expect(isPastDate('2026-12-31T11:59', now)).toBe(true);
  expect(isPastDate('2026-12-31T12:30', now)).toBe(false);
  expect(isPastDate('', now)).toBe(false);
});
