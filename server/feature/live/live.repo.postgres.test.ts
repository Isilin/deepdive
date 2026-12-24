import { and, eq, sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vite-plus/test';

import { withUser, type Caller } from '../../db/client.js';
import {
  dive_event,
  dive_member,
  live_member,
  live_program,
} from '../../db/schema.js';
import {
  createPlayer,
  makeTestDb,
  type TestDb,
} from '../../db/testing/test-db.js';
import { makeDiveRepo } from '../dive/dive.repo.postgres.js';
import type { ProgramLocation } from '../dive/dive.rules.js';
import { makeDiverRepo } from '../diver/diver.repo.postgres.js';
import { makeProgramRepo } from '../program/program.repo.postgres.js';
import { makeLiveRepo } from './live.repo.postgres.js';
import type { LiveDive } from './live.schema.js';

const user = (dreadcastId: string): Caller => ({ dreadcastId, role: 'user' });
const alice = user('10001');
const bob = user('10002');
const carl = user('10003');
const dana = user('10004');

let testDb: TestDb;
const dives = (caller: Caller) => makeDiveRepo(testDb.db, caller);
const live = (caller: Caller) => makeLiveRepo(testDb.db, caller);
const programs = (caller: Caller) => makeProgramRepo(testDb.db, caller);

const sheet = (caller: Caller, persona: string, naturalUba = 230) =>
  makeDiverRepo(testDb.db, caller).saveOwn({
    persona,
    avatarUrl: null,
    specialties: [],
    naturalUba,
    equipmentUba: 30,
  });

beforeAll(async () => {
  testDb = await makeTestDb();
  for (const [id, name] of [
    ['10001', 'Alice'],
    ['10002', 'Bob'],
    ['10003', 'Carl'],
    ['10004', 'Dana'],
  ] as const) {
    await createPlayer(testDb, id, { name });
  }
  await sheet(alice, 'Aria');
  await sheet(carl, 'Kern');
}, 60_000);

afterAll(() => testDb.close());

const program = async (name: string, author = alice, variableCpu = false) =>
  (
    await programs(author).create({
      name,
      type: 'Killer',
      imageUrl: null,
      sourceUrl: null,
      visibility: author === alice ? 'libre' : 'perso',
      version: {
        label: 'V1',
        changes: '',
        class: 2,
        classMin: variableCpu ? 1 : null,
        classMax: variableCpu ? 3 : null,
        variableCpu,
        scope: null,
        description: '',
        effect: '',
        usage: '',
        validated: true,
      },
    })
  ).id;

/** Alice created it, Bob is its operator, Carl dives with two programs. */
const prepare = async () => {
  const { id } = await dives(alice).create({
    name: 'Sous-réseau',
    scheduledAt: null,
    objective: '',
    briefing: '',
    crewId: null,
  });
  await dives(alice).addMember(id, bob.dreadcastId);
  await dives(alice).setRoles(id, bob.dreadcastId, ['operateur']);
  await dives(alice).addMember(id, carl.dreadcastId);
  const load = async (name: string, location: ProgramLocation) => {
    const programId = await program(name, carl);
    await dives(carl).load(id, carl.dreadcastId, programId, location);
    return programId;
  };
  return {
    id,
    lame: await load('Lame', 'embarque'),
    ecran: await load('Écran', 'stocke'),
  };
};

const started = async () => {
  const prepared = await prepare();
  await live(alice).start(prepared.id);
  return prepared;
};

const refused = (status: number, code?: string) => ({
  status,
  ...(code && { code }),
});

const carlIn = (dive: LiveDive | null) =>
  dive?.members.find(({ dreadcastId }) => dreadcastId === carl.dreadcastId);
const stateOf = (dive: LiveDive | null, programId: string) =>
  carlIn(dive)?.programs.find(({ id }) => id === programId);
const lines = (dive: LiveDive | null) =>
  dive?.events.map(({ kind, actorName, memberName, programName, value }) =>
    [kind, actorName, memberName, programName, value]
      .filter((part) => part !== null)
      .join(' '),
  );

const read = async (caller: Caller, id: string) => {
  const dive = await live(caller).get(id);
  if (dive === 'unchanged') {
    throw new Error('Nothing asked for the changes only');
  }
  return dive;
};

describe('starting', () => {
  it('is for those who run the dive', async () => {
    const { id } = await prepare();
    expect(await read(carl, id)).toBeNull();
    await expect(live(carl).start(id)).rejects.toMatchObject(refused(403));
    await expect(live(dana).start(id)).rejects.toMatchObject(refused(404));

    const dive = await live(bob).start(id);
    expect(dive).toMatchObject({
      access: { manage: true, loadAll: true },
      members: [
        { name: 'Aria', pv: 3, storage: 5, cpu: 3 },
        { name: 'Bob', storage: null, cpu: null, programs: [] },
        {
          name: 'Kern',
          programs: [
            { name: 'Écran', location: 'stocke', activeCpu: null },
            { name: 'Lame', location: 'embarque', activeCpu: null },
          ],
        },
      ],
    });
    expect(lines(dive)).toEqual(['debut Bob']);
    expect((await dives(carl).get(id)).startedAt).toBe(dive?.startedAt);
  });

  it('twice changes nothing', async () => {
    const { id } = await started();
    const first = await read(alice, id);
    const second = await live(bob).start(id);
    expect(second?.startedAt).toBe(first?.startedAt);
    expect(second?.revision).toBe(first?.revision);
  });

  it('needs someone in the team', async () => {
    const { id } = await dives(alice).create({
      name: 'Vide',
      scheduledAt: null,
      objective: '',
      briefing: '',
      crewId: null,
    });
    await dives(alice).removeMember(id, alice.dreadcastId);
    await expect(live(alice).start(id)).rejects.toMatchObject(refused(422));
  });

  it('freezes the team and what it takes along', async () => {
    const { id, lame, ecran } = await started();
    const locked = refused(409, 'DIVE_STARTED');
    await expect(
      dives(alice).addMember(id, dana.dreadcastId),
    ).rejects.toMatchObject(locked);
    await expect(
      dives(alice).removeMember(id, carl.dreadcastId),
    ).rejects.toMatchObject(locked);
    await expect(
      dives(carl).removeMember(id, carl.dreadcastId),
    ).rejects.toMatchObject(locked);
    await expect(
      dives(carl).load(id, carl.dreadcastId, ecran, 'embarque'),
    ).rejects.toMatchObject(locked);
    await expect(
      dives(carl).unload(id, carl.dreadcastId, lame),
    ).rejects.toMatchObject(locked);

    // The sheet and the program change, the dive does not.
    await sheet(carl, 'Autre', 150);
    await programs(carl).remove(lame);
    expect(carlIn(await read(alice, id))).toMatchObject({
      name: 'Kern',
      cpu: 3,
      programs: [{ name: 'Écran' }, { name: 'Lame' }],
    });
    await sheet(carl, 'Kern');
  });
});

describe('acting', () => {
  it('is for the diver and the operator', async () => {
    const { id, lame } = await started();
    const me = carl.dreadcastId;
    await expect(live(alice).setPv(id, me, 2)).rejects.toMatchObject(
      refused(403),
    );
    await expect(live(alice).activate(id, me, lame, 2)).rejects.toMatchObject(
      refused(403),
    );
    await expect(live(dana).setPv(id, me, 2)).rejects.toMatchObject(
      refused(404),
    );
    expect(carlIn(await live(carl).setPv(id, me, 2))?.pv).toBe(2);
    expect(carlIn(await live(bob).setPv(id, me, 1))?.pv).toBe(1);
    // The operator has no body in the Matrix.
    await expect(live(bob).setPv(id, bob.dreadcastId, 2)).rejects.toMatchObject(
      refused(422),
    );
  });

  it('said twice counts once', async () => {
    const { id, lame } = await started();
    const me = carl.dreadcastId;
    // The diver and the operator report the same wound.
    await Promise.all([
      live(carl).setPv(id, me, 2),
      live(bob).setPv(id, me, 2),
    ]);
    await live(carl).activate(id, me, lame, 2);
    const dive = await live(bob).activate(id, me, lame, 2);
    expect(carlIn(dive)?.pv).toBe(2);
    expect(dive?.events.map(({ kind }) => kind)).toEqual([
      'active',
      'blessure',
      'debut',
    ]);
  });

  it('turns programs on and off, a fixed CPU staying fixed', async () => {
    const { id, lame, ecran } = await started();
    const me = carl.dreadcastId;
    expect(stateOf(await live(carl).activate(id, me, lame, 2), lame)).toEqual(
      expect.objectContaining({ activeCpu: 2 }),
    );
    await expect(live(carl).activate(id, me, lame, 1)).rejects.toMatchObject(
      refused(422),
    );
    await expect(live(carl).activate(id, me, ecran, 2)).rejects.toMatchObject(
      refused(409, 'PROGRAM_STORED'),
    );
    const off = await live(bob).activate(id, me, lame, null);
    expect(stateOf(off, lame)?.activeCpu).toBeNull();
    expect(lines(off)).toEqual([
      'coupe Bob Kern Lame',
      'active Kern Kern Lame',
      'debut Aria',
    ]);
  });

  it('lets a variable CPU be chosen, and changed', async () => {
    const { id } = await prepare();
    const boost = await program('Élan', carl, true);
    await dives(carl).load(id, carl.dreadcastId, boost, 'embarque');
    await live(alice).start(id);
    await live(carl).activate(id, carl.dreadcastId, boost, 1);
    const dive = await live(carl).activate(id, carl.dreadcastId, boost, 3);
    expect(stateOf(dive, boost)?.activeCpu).toBe(3);
    expect(lines(dive)?.slice(0, 2)).toEqual([
      'active Kern Kern Élan 3',
      'active Kern Kern Élan 1',
    ]);
  });

  it('swaps programs, for the operator only', async () => {
    const { id, lame, ecran } = await started();
    const me = carl.dreadcastId;
    await live(carl).activate(id, me, lame, 2);
    await expect(live(carl).swap(id, me, ecran, lame)).rejects.toMatchObject(
      refused(403),
    );
    const swapped = await live(bob).swap(id, me, ecran, lame);
    expect(stateOf(swapped, ecran)).toMatchObject({ location: 'embarque' });
    // An active program stops when it leaves the implant.
    expect(stateOf(swapped, lame)).toMatchObject({
      location: 'stocke',
      activeCpu: null,
    });
    expect(swapped?.events[0]).toMatchObject({
      kind: 'echange',
      actorName: 'Bob',
      memberName: 'Kern',
      programName: 'Écran',
      otherProgramName: 'Lame',
    });
    // Again: already done.
    expect((await live(bob).swap(id, me, ecran, lame))?.revision).toBe(
      swapped?.revision,
    );
    // Without taking anything out.
    const both = await live(bob).swap(id, me, lame, null);
    expect(carlIn(both)?.programs.map(({ location }) => location)).toEqual([
      'embarque',
      'embarque',
    ]);
  });

  it('is refused before the start', async () => {
    const { id } = await prepare();
    await expect(
      live(carl).setPv(id, carl.dreadcastId, 2),
    ).rejects.toMatchObject(refused(409, 'DIVE_NOT_STARTED'));
  });
});

describe('following', () => {
  it('sends only what changed', async () => {
    const { id } = await started();
    const dive = await read(carl, id);
    expect(await live(carl).get(id, dive?.revision)).toBe('unchanged');
    await live(bob).setPv(id, carl.dreadcastId, 2);
    expect(await live(carl).get(id, dive?.revision)).toMatchObject({
      members: expect.arrayContaining([
        expect.objectContaining({ name: 'Kern', pv: 2 }),
      ]),
    });
    await expect(live(dana).get(id, 0)).rejects.toMatchObject(refused(404));
  });

  it('sees the briefing and the places change', async () => {
    const { id, lame } = await started();
    await live(carl).activate(id, carl.dreadcastId, lame, 2);
    const { updatedAt } = await dives(alice).get(id);
    const { revision } = (await read(carl, id))!;
    await dives(alice).update(id, {
      name: 'Sous-réseau',
      scheduledAt: null,
      objective: '',
      briefing: 'Repli.',
      updatedAt,
    });
    expect(await live(carl).get(id, revision)).toMatchObject({
      briefing: 'Repli.',
    });

    // Carl takes over from Bob: out of the Matrix, his programs stop.
    await dives(alice).setRoles(id, bob.dreadcastId, ['soutien']);
    await dives(alice).setRoles(id, carl.dreadcastId, ['operateur']);
    const dive = await read(carl, id);
    expect(dive?.access.loadAll).toBe(true);
    expect(carlIn(dive)?.programs).toEqual([]);
    expect(dive?.events[0]).toMatchObject({
      kind: 'poste',
      actorName: 'Aria',
      memberName: 'Kern',
      roles: ['operateur'],
    });
    await dives(alice).setRoles(id, carl.dreadcastId, ['soutien']);
    expect(stateOf(await read(carl, id), lame)?.activeCpu).toBeNull();
  });
});

describe('resetting', () => {
  it('gives the preparation back as it was', async () => {
    const { id, lame, ecran } = await started();
    const before = await read(alice, id);
    await live(bob).swap(id, carl.dreadcastId, ecran, lame);
    await expect(live(carl).reset(id)).rejects.toMatchObject(refused(403));
    await live(alice).reset(id);

    // A screen that was following learns it.
    expect(await live(carl).get(id, before?.revision)).toBeNull();
    const { startedAt, members } = await dives(carl).get(id);
    expect(startedAt).toBeNull();
    expect(
      members.at(-1)?.programs.map(({ name, location }) => [name, location]),
    ).toEqual([
      ['Écran', 'stocke'],
      ['Lame', 'embarque'],
    ]);
    const again = await live(alice).start(id);
    expect(again?.events).toHaveLength(1);
    expect(again?.revision).toBeGreaterThan(before?.revision ?? 0);
  });
});

it('is held by the database itself', async () => {
  const { id, lame, ecran } = await started();
  const as = (caller: Caller, work: Parameters<typeof withUser>[2]) =>
    withUser(testDb.db, caller, work);
  const hisPv = and(
    eq(live_member.dive_id, id),
    eq(live_member.player_id, carl.dreadcastId),
  );

  // The leader is not the operator; an outsider sees nothing.
  const touched = await as(alice, (tx) =>
    tx.update(live_member).set({ pv: 0 }).where(hisPv).returning(),
  );
  expect(touched).toEqual([]);
  expect(
    await as(dana, (tx) =>
      tx.select().from(dive_event).where(eq(dive_event.dive_id, id)),
    ),
  ).toEqual([]);

  // Nobody writes the journal by hand, nor swaps in place of the operator.
  for (const work of [
    (tx: Parameters<Parameters<typeof withUser>[2]>[0]) =>
      tx
        .insert(dive_event)
        .values({ dive_id: id, kind: 'soin', actor_name: 'Faux' }),
    (tx: Parameters<Parameters<typeof withUser>[2]>[0]) =>
      tx
        .update(live_program)
        .set({ location: 'embarque' })
        .where(eq(live_program.program_id, ecran)),
    (tx: Parameters<Parameters<typeof withUser>[2]>[0]) =>
      tx.execute(
        sql`SELECT private.swap_program(${id}::uuid, ${carl.dreadcastId}, ${ecran}::uuid, ${lame}::uuid)`,
      ),
    (tx: Parameters<Parameters<typeof withUser>[2]>[0]) =>
      tx.execute(sql`SELECT private.reset_dive(${id}::uuid)`),
  ]) {
    await expect(as(carl, work)).rejects.toMatchObject({ code: '42501' });
  }
  expect(
    await as(dana, (tx) =>
      tx.select().from(dive_member).where(eq(dive_member.dive_id, id)),
    ),
  ).toEqual([]);
});
