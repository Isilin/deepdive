import { describe, expect, it } from 'vite-plus/test';

import { applyActions } from './live.actions';
import {
  formatElapsed,
  isOwnEvent,
  journalLine,
  withPersonas,
  startFrom,
} from './live.format';
import { readKey } from './live.keys';
import { keepSlots } from './live.slots';
import {
  alertsOf,
  barMembers,
  cpuOver,
  defaultView,
  isDown,
  liveTitle,
  parseLiveView,
  teamLine,
} from './live.view';

import type {
  LiveEvent,
  LiveMember,
  LiveProgram,
} from '@server/feature/live/live.schema';

const program = (
  id: string,
  location: LiveProgram['location'],
  activeCpu: number | null = null,
): LiveProgram => ({
  id,
  location,
  activeCpu,
  name: id,
  type: 'Killer',
  versionLabel: 'V1',
  class: 2,
  classMin: null,
  classMax: null,
  variableCpu: false,
  scope: null,
  validated: true,
  readable: true,
});

const member = (
  dreadcastId: string,
  roles: LiveMember['roles'],
  programs: LiveProgram[] = [],
): LiveMember => ({
  dreadcastId,
  name: dreadcastId,
  persona: null,
  avatarUrl: null,
  roles,
  pv: 3,
  storage: 5,
  cpu: 3,
  programs,
});

describe('keepSlots', () => {
  it('gives the place of what leaves to what comes', () => {
    const start = keepSlots([], ['a', 'b', 'c']);
    expect(start).toEqual(['a', 'b', 'c']);
    // The server sorts by name: the order must not matter.
    expect(keepSlots(start, ['0', 'a', 'c'])).toEqual(['a', '0', 'c']);
  });

  it('leaves a hole rather than moving the others', () => {
    expect(keepSlots(['a', 'b', 'c'], ['a', 'c'])).toEqual(['a', null, 'c']);
    expect(keepSlots(['a', null, 'c'], ['a', 'c', 'd', 'e'])).toEqual([
      'a',
      'd',
      'c',
      'e',
    ]);
  });

  it('is the same array when nothing moves', () => {
    const slots = ['a', null, 'c'];
    expect(keepSlots(slots, ['c', 'a'])).toBe(slots);
  });
});

describe('alertsOf', () => {
  it('names who is down and who is over their CPU', () => {
    const down = { ...member('a', ['offensif']), pv: 0 };
    const over = member('b', ['offensif'], [program('p', 'embarque', 5)]);
    expect([...alertsOf([down, over, member('c', ['offensif'])])]).toEqual([
      ['pv a', '0 PV\u00A0: a'],
      ['cpu b', 'CPU dépassé\u00A0: b'],
    ]);
    expect(alertsOf([down], 'a').get('pv a')).toBe('0 PV\u00A0: vous');
    expect(liveTitle('Assaut', [down], 'a')).toBe('0 PV\u00A0: vous · Assaut');
  });
});

describe('barMembers', () => {
  const team = ['a', 'b', 'c', 'd', 'e', 'f'].map((id) =>
    member(id, ['offensif']),
  );
  const ids = (members: ReadonlyArray<LiveMember>) =>
    members.map(({ dreadcastId }) => dreadcastId);

  it('names a small team whole', () => {
    expect(barMembers(team.slice(0, 4))).toEqual({
      shown: team.slice(0, 4),
      others: [],
    });
  });

  it('names those who need attention, in the order of the team', () => {
    const { shown, others } = barMembers(
      team.map((diver, index) => ({
        ...diver,
        pv: [3, 1, 2, 3, 3, 0][index] ?? 3,
        programs: index === 3 ? [program('lame', 'embarque', 4)] : [],
      })),
    );
    expect(ids(shown)).toEqual(['b', 'd', 'f']);
    expect(ids(others)).toEqual(['a', 'c', 'e']);
  });
});

it('counts minutes, then hours', () => {
  expect(formatElapsed(-500)).toBe('00:00');
  expect(formatElapsed(948_900)).toBe('15:48');
  expect(formatElapsed(3_723_000)).toBe('1:02:03');
});

it('takes an hour as the last time it was', () => {
  const at = (day: number, hours: number, minutes: number) =>
    new Date(2026, 11, day, hours, minutes).getTime();
  expect(startFrom('21:20', at(24, 21, 42))).toBe(at(24, 21, 20));
  expect(startFrom('23:50', at(25, 0, 10))).toBe(at(24, 23, 50));
  expect(startFrom('', at(24, 21, 42))).toBeNull();
  expect(startFrom('21', at(24, 21, 42))).toBeNull();
});

it('sees who has no PV left, and who takes too much CPU', () => {
  const kern = member(
    'kern',
    [],
    [program('lame', 'embarque', 2), program('ecran', 'embarque', 2)],
  );
  expect(cpuOver(kern)).toBe(1);
  expect(cpuOver({ ...kern, cpu: 4 })).toBe(0);
  // No sheet: nothing to go over.
  expect(cpuOver({ ...kern, cpu: null })).toBe(0);
  expect(isDown(kern)).toBe(false);
  expect(isDown({ pv: 0 })).toBe(true);
});

describe('applyActions', () => {
  const live = {
    members: [
      member(
        'kern',
        [],
        [program('lame', 'embarque', 2), program('ecran', 'stocke')],
      ),
      member('aria', []),
    ],
  };
  const kern = (orders: Parameters<typeof applyActions>[1]) =>
    applyActions(live, orders).members[0];

  it('shows the orders in turn, for their diver only', () => {
    const after = applyActions(live, [
      { action: 'pv', dreadcastId: 'kern', pv: 2 },
      { action: 'pv', dreadcastId: 'kern', pv: 1 },
      {
        action: 'activation',
        dreadcastId: 'kern',
        programId: 'lame',
        cpu: null,
      },
    ]);
    expect(after.members[0]).toMatchObject({
      pv: 1,
      programs: [{ activeCpu: null }, {}],
    });
    expect(after.members[1]).toBe(live.members[1]);
    expect(live.members[0]?.pv).toBe(3);
  });

  it('adds a forgotten program in its place, once, and takes one out', () => {
    const bastille = program('bastille', 'stocke');
    const load = {
      action: 'load',
      dreadcastId: 'kern',
      program: bastille,
    } as const;
    expect(kern([load, load])?.programs.map(({ id }) => id)).toEqual([
      'bastille',
      'ecran',
      'lame',
    ]);
    expect(
      kern([{ action: 'unload', dreadcastId: 'kern', programId: 'lame' }])
        ?.programs,
    ).toMatchObject([{ id: 'ecran' }]);
  });

  it('stops the program that leaves the implant', () => {
    expect(
      kern([
        {
          action: 'swap',
          dreadcastId: 'kern',
          entering: 'ecran',
          leaving: 'lame',
        },
        // Too late: it is stored now.
        {
          action: 'activation',
          dreadcastId: 'kern',
          programId: 'lame',
          cpu: 2,
        },
      ])?.programs,
    ).toMatchObject([
      { id: 'lame', location: 'stocke', activeCpu: null },
      { id: 'ecran', location: 'embarque' },
    ]);
  });
});

describe('liveTitle', () => {
  it('puts what cannot wait before the name of the dive', () => {
    const well = member('kern', []);
    const down = (id: string) => ({ ...member(id, []), pv: 0 });
    expect(liveTitle('Assaut', [well])).toBe('Assaut');
    expect(liveTitle('Assaut', [well, down('aria')])).toBe(
      '0 PV\u00A0: aria · Assaut',
    );
    expect(liveTitle('Assaut', ['a', 'b', 'c'].map(down))).toBe(
      '0 PV\u00A0: a, b +1 · Assaut',
    );
    const over = {
      ...down('v4r'),
      cpu: 1,
      programs: [program('lame', 'embarque', 3)],
    };
    expect(liveTitle('Assaut', [over])).toBe(
      '0 PV\u00A0: v4r · CPU +2\u00A0: v4r · Assaut',
    );
  });
});

describe('views', () => {
  it('gives the team to those who lead, their panel to the divers', () => {
    expect(defaultView(member('kern', ['eclaireur']))).toBe('moi');
    expect(defaultView(member('aria', ['offensif', 'chef']))).toBe('equipe');
    expect(defaultView(undefined)).toBe('equipe');
    expect(parseLiveView('moi')).toBe('moi');
    expect(parseLiveView('autre')).toBeUndefined();
  });

  it('says who dives and who stays outside', () => {
    expect(teamLine({ members: [member('kern', [])] })).toBe(
      '1 plongeur, sans opérateur',
    );
    expect(
      teamLine({
        members: [
          member('v4r', ['operateur']),
          member('a', []),
          member('b', []),
        ],
      }),
    ).toBe('2 plongeurs, opérateur v4r');
  });
});

describe('journalLine', () => {
  const event = (fields: Partial<LiveEvent>): LiveEvent => ({
    id: 1,
    at: '2026-12-24T20:20:00Z',
    kind: 'debut',
    actorId: 'v4r',
    actorName: 'v4r',
    memberId: 'kern',
    memberName: 'Kern',
    programName: 'Lame',
    otherProgramName: null,
    value: null,
    roles: null,
    ...fields,
  });
  const own = { actorId: 'kern', actorName: 'Kern' };
  const line = (fields: Partial<LiveEvent>) => {
    const said = event(fields);
    return journalLine({ ...said, isOwn: isOwnEvent(said) });
  };
  const say = (fields: Partial<LiveEvent>) => line(fields).text;

  it('says who did what, and for whom', () => {
    expect(say({})).toBe('v4r lance la plongée');
    expect(say({ kind: 'fin' })).toBe('v4r clôture la plongée');
    expect(say({ kind: 'reprise' })).toBe('v4r rouvre la plongée');
    expect(say({ kind: 'active', ...own })).toBe('Kern active Lame');
    expect(say({ kind: 'active', value: 3 })).toBe(
      'v4r active Lame avec 3 CPU pour Kern',
    );
    expect(say({ kind: 'coupe' })).toBe('v4r coupe Lame pour Kern');
    expect(say({ kind: 'echange', otherProgramName: 'Écran' })).toBe(
      'v4r échange Écran contre Lame pour Kern',
    );
    expect(say({ kind: 'echange' })).toBe('v4r embarque Lame pour Kern');
    expect(say({ kind: 'soin', value: 2, ...own })).toBe('Kern remonte à 2 PV');
    expect(say({ kind: 'poste', roles: ['chef'] })).toContain(
      'Kern\u00A0: Chef',
    );
  });

  it('tells the corrections', () => {
    expect(say({ kind: 'arrivee' })).toBe('v4r ajoute Kern à l’équipe');
    expect(say({ kind: 'arrivee', ...own })).toBe('Kern rejoint la plongée');
    expect(say({ kind: 'depart' })).toBe('v4r retire Kern de l’équipe');
    expect(say({ kind: 'depart', ...own })).toBe('Kern quitte la plongée');
    expect(say({ kind: 'stocke' })).toBe('v4r ajoute Lame aux stockés de Kern');
    expect(say({ kind: 'stocke', ...own })).toBe(
      'Kern ajoute Lame à ses stockés',
    );
    expect(say({ kind: 'retrait' })).toBe(
      'v4r retire Lame du chargement de Kern',
    );
    expect(say({ kind: 'heure', value: 5 })).toBe(
      'v4r corrige l’heure de début\u00A0: 5 min plus tôt',
    );
    expect(say({ kind: 'heure', value: -3 })).toContain('3 min plus tard');
    expect(say({ kind: 'heure', value: 0 })).toBe(
      'v4r corrige l’heure de début',
    );
  });

  it('makes grave wounds stand out', () => {
    expect(line({ kind: 'blessure', value: 1, ...own })).toEqual({
      text: 'Kern tombe à 1 PV',
      tone: 'danger',
    });
    expect(line({ kind: 'blessure', value: 2 })).toEqual({
      text: 'Kern tombe à 2 PV, noté par v4r',
      tone: 'warning',
    });
  });
});

describe('withPersonas', () => {
  const kern = { dreadcastId: 'kern', name: 'Kern', persona: 'Lucarne' };
  const event: LiveEvent = {
    id: 1,
    at: '2026-12-24T20:20:00Z',
    kind: 'blessure',
    actorId: 'v4r',
    actorName: 'v4r',
    memberId: 'kern',
    memberName: 'Kern',
    programName: null,
    otherProgramName: null,
    value: 0,
    roles: null,
  };

  it('gives both names to who reads the personas', () => {
    expect(withPersonas(event, [kern], 'v4r')).toMatchObject({
      actorName: 'v4r',
      memberName: 'Lucarne (Kern)',
    });
  });

  it('leaves one’s own name, and those without a known persona', () => {
    expect(withPersonas(event, [kern], 'kern').memberName).toBe('Kern');
    expect(
      withPersonas(event, [{ ...kern, persona: null }], 'v4r').memberName,
    ).toBe('Kern');
    expect(withPersonas(event, [], 'v4r').memberName).toBe('Kern');
  });
});

describe('the keys of the live', () => {
  const press = (code: string, key: string) => readKey({ code, key });

  it('reads a program by its place, whatever the keyboard types there', () => {
    expect(press('Digit1', '1')).toEqual({ program: 0 });
    // French keyboard, without Shift.
    expect(press('Digit1', '&')).toEqual({ program: 0 });
    expect(press('Digit6', '-')).toEqual({ program: 5 });
    expect(press('Numpad9', '9')).toEqual({ program: 8 });
  });

  it('reads wounds by letter or by sign', () => {
    expect(press('KeyB', 'b')).toEqual({ pv: -1 });
    expect(press('KeyS', 'S')).toEqual({ pv: 1 });
    expect(press('NumpadSubtract', '-')).toEqual({ pv: -1 });
    expect(press('Equal', '+')).toEqual({ pv: 1 });
  });

  it('goes from a panel to the next with the arrows', () => {
    expect(press('ArrowRight', 'ArrowRight')).toEqual({ panel: 1 });
    expect(press('ArrowLeft', 'ArrowLeft')).toEqual({ panel: -1 });
  });

  it('leaves the others alone', () => {
    expect(press('Digit0', 'à')).toBeNull();
    // The pad without its lock.
    expect(press('Numpad1', 'End')).toBeNull();
    expect(press('KeyA', 'a')).toBeNull();
    expect(press('Space', ' ')).toBeNull();
  });
});
