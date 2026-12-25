import { describe, expect, it } from 'vite-plus/test';

import { applyActions } from './live.actions';
import { formatElapsed, isOwnEvent, journalLine } from './live.format';
import { defaultView, parseLiveView, teamLine } from './live.view';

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
});

const member = (
  dreadcastId: string,
  roles: LiveMember['roles'],
  programs: LiveProgram[] = [],
): LiveMember => ({
  dreadcastId,
  name: dreadcastId,
  avatarUrl: null,
  roles,
  pv: 3,
  storage: 5,
  cpu: 3,
  programs,
});

it('counts minutes, then hours', () => {
  expect(formatElapsed(-500)).toBe('00:00');
  expect(formatElapsed(948_900)).toBe('15:48');
  expect(formatElapsed(3_723_000)).toBe('1:02:03');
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
