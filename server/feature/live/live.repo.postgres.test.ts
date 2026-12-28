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
  createSheet,
  createTrust,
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
/** Operates one dive only: the one of the test. */
const eve = user('10005');
const admin: Caller = { dreadcastId: '10009', role: 'admin' };

let testDb: TestDb;
const dives = (caller: Caller) => makeDiveRepo(testDb.db, caller);
const live = (caller: Caller) => makeLiveRepo(testDb.db, caller);
const programs = (caller: Caller) => makeProgramRepo(testDb.db, caller);

const sheet = (caller: Caller, persona: string, naturalUba = 230) =>
  createSheet(testDb, caller, { persona, naturalUba });

beforeAll(async () => {
  testDb = await makeTestDb();
  for (const [id, name] of [
    ['10001', 'Alice'],
    ['10002', 'Bob'],
    ['10003', 'Carl'],
    ['10004', 'Dana'],
    ['10005', 'Eve'],
  ] as const) {
    await createPlayer(testDb, id, { name });
  }
  await createTrust(testDb, ['10001', '10002', '10003', '10004', '10005']);
  await createPlayer(testDb, '10009', { name: 'Admine', role: 'admin' });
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
        { name: 'Alice', persona: 'Aria', pv: 3, storage: 5, cpu: 3 },
        { name: 'Bob', persona: null, storage: null, cpu: null, programs: [] },
        {
          name: 'Carl',
          persona: 'Kern',
          programs: [
            { name: 'Écran', location: 'stocke', activeCpu: null },
            { name: 'Lame', location: 'embarque', activeCpu: null },
          ],
        },
      ],
    });
    expect(lines(dive)).toEqual(['debut Bob']);
    // Personal programs of Carl: the others see them, not their sheets.
    const readable = (seen: LiveDive | null) =>
      carlIn(seen)?.programs.map((loaded) => loaded.readable);
    expect(readable(dive)).toEqual([false, false]);
    expect(readable(await read(carl, id))).toEqual([true, true]);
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

  it('freezes the programs, not the sheets', async () => {
    const { id, lame, ecran } = await started();
    const locked = refused(409, 'DIVE_STARTED');
    await expect(
      dives(carl).load(id, carl.dreadcastId, ecran, 'embarque'),
    ).rejects.toMatchObject(locked);
    await expect(
      dives(carl).unload(id, carl.dreadcastId, lame),
    ).rejects.toMatchObject(locked);

    // The program goes, the dive keeps it; the sheet counts at once.
    await sheet(carl, 'Autre', 150);
    await programs(carl).remove(lame);
    expect(carlIn(await read(carl, id))).toMatchObject({
      persona: 'Autre',
      cpu: 1,
      programs: [{ name: 'Écran' }, { name: 'Lame' }],
    });
    await sheet(carl, 'Kern');
  });
});

describe('a sheet', () => {
  const divers = (caller: Caller) => makeDiverRepo(testDb.db, caller);
  const change = (caller: Caller, persona?: string) =>
    divers(caller).save(carl.dreadcastId, {
      naturalUba: 260,
      ...(persona ? { identity: { persona, avatarUrl: null } } : {}),
    });

  it('is corrected by the operator, the persona during the dive only', async () => {
    const { id } = await prepare();
    await dives(alice).setRoles(id, bob.dreadcastId, []);
    await dives(alice).addMember(id, eve.dreadcastId);
    await dives(alice).setRoles(id, eve.dreadcastId, ['operateur']);
    await expect(change(eve, 'Vue')).rejects.toMatchObject(refused(403));
    expect((await change(eve)).access).toEqual({ edit: true, persona: false });
    expect((await change(eve)).diver?.persona).toBeNull();
    await expect(change(alice)).rejects.toMatchObject(refused(403));

    await live(alice).start(id);
    const before = await read(eve, id);
    expect((await change(eve, 'Vue')).diver?.persona).toBe('Vue');
    const after = await read(eve, id);
    expect(carlIn(after)).toMatchObject({ persona: 'Vue', cpu: 4 });
    expect(after?.revision).toBeGreaterThan(before?.revision ?? 0);

    await dives(alice).end(id);
    await expect(change(eve)).rejects.toMatchObject(refused(403));
    expect((await divers(eve).get(carl.dreadcastId)).profiles).toEqual([]);
    await sheet(carl, 'Kern');
  });
});

describe('personas', () => {
  const personas = (dive: LiveDive | null) =>
    dive?.members.map(({ persona }) => persona);

  it('are for the diver, the operator and the admins', async () => {
    const { id } = await started();
    expect(personas(await read(bob, id))).toEqual(['Aria', null, 'Kern']);
    expect(personas(await read(admin, id))).toEqual(['Aria', null, 'Kern']);
    expect(personas(await read(carl, id))).toEqual([null, null, 'Kern']);
    // The leader is a diver like the others.
    await dives(alice).setRoles(id, alice.dreadcastId, ['chef']);
    expect(personas(await read(alice, id))).toEqual(['Aria', null, null]);
    expect(JSON.stringify(await read(alice, id))).not.toContain('Kern');

    // The operator’s place gives them, and takes them back.
    await dives(alice).setRoles(id, bob.dreadcastId, ['soutien']);
    expect(personas(await read(bob, id))).toEqual([null, null, null]);
  });

  it('are closed with the dive, even in the database', async () => {
    const { id } = await started();
    const known = async () =>
      (
        await withUser(testDb.db, bob, (tx) =>
          tx.execute(
            sql`SELECT persona FROM private.live_personas(${id}::uuid)`,
          ),
        )
      ).rows;
    expect(await known()).toHaveLength(3);
    await dives(alice).end(id);
    expect(await known()).toEqual([]);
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
      'coupe Bob Carl Lame',
      'active Carl Carl Lame',
      'debut Alice',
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
      'active Carl Carl Élan 3',
      'active Carl Carl Élan 1',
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
      memberName: 'Carl',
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

describe('correcting a loadout', () => {
  it('lets the diver add to what is stored, the operator anywhere', async () => {
    const { id, lame, ecran } = await started();
    const me = carl.dreadcastId;
    const oubli = await program('Oubli', carl);
    const libre = await program('Partagé');

    await expect(
      live(carl).load(id, me, oubli, 'embarque'),
    ).rejects.toMatchObject(refused(403));
    await expect(
      live(alice).load(id, me, libre, 'stocke'),
    ).rejects.toMatchObject(refused(403));
    const added = await live(carl).load(id, me, oubli, 'stocke');
    expect(stateOf(added, oubli)).toMatchObject({
      name: 'Oubli',
      location: 'stocke',
      activeCpu: null,
    });
    // Personal to Carl: the operator does not see it in the catalogue.
    expect(await dives(bob).usablePrograms(id, me)).not.toContain(oubli);
    expect(await dives(carl).usablePrograms(id, me)).toContain(oubli);

    const loaded = await live(bob).load(id, me, libre, 'embarque');
    expect(stateOf(loaded, libre)).toMatchObject({ location: 'embarque' });
    // Said twice: already done. Elsewhere: the operator swaps.
    expect((await live(bob).load(id, me, libre, 'embarque'))?.revision).toBe(
      loaded?.revision,
    );
    await expect(
      live(carl).load(id, me, libre, 'stocke'),
    ).rejects.toMatchObject(refused(409, 'PROGRAM_LOADED'));

    await expect(live(carl).unload(id, me, lame)).rejects.toMatchObject(
      refused(403),
    );
    await live(carl).unload(id, me, ecran);
    const left = await live(bob).unload(id, me, lame);
    expect(carlIn(left)?.programs.map(({ name }) => name)).toEqual([
      'Oubli',
      'Partagé',
    ]);
    expect((await live(bob).unload(id, me, lame))?.revision).toBe(
      left?.revision,
    );
    expect(lines(left)).toEqual([
      'retrait Bob Carl Lame',
      'retrait Carl Carl Écran',
      'echange Bob Carl Partagé',
      'stocke Carl Carl Oubli',
      'debut Alice',
    ]);

    // The preparation is corrected too: a reset does not lose it.
    await live(alice).reset(id);
    expect(
      (await dives(carl).get(id)).members
        .at(-1)
        ?.programs.map(({ name, location }) => [name, location]),
    ).toEqual([
      ['Oubli', 'stocke'],
      ['Partagé', 'embarque'],
    ]);
  });

  it('refuses a program the diver may not use, and one for the operator', async () => {
    const { id } = await started();
    const secret = await program('Secret de Bob', bob);
    await expect(
      live(bob).load(id, carl.dreadcastId, secret, 'stocke'),
    ).rejects.toMatchObject(refused(422));
    await expect(
      live(carl).load(id, carl.dreadcastId, secret, 'stocke'),
    ).rejects.toMatchObject(refused(404));
    await expect(
      live(bob).load(id, bob.dreadcastId, secret, 'stocke'),
    ).rejects.toMatchObject(refused(422));
  });
});

describe('correcting the team', () => {
  it('brings someone in, then out, the journal keeping both', async () => {
    const { id } = await started();
    await expect(
      dives(carl).addMember(id, dana.dreadcastId),
    ).rejects.toMatchObject(refused(403));
    await dives(alice).addMember(id, dana.dreadcastId);
    // Twice: already there.
    await dives(bob).addMember(id, dana.dreadcastId);
    const joined = await read(dana, id);
    expect(joined?.members.at(-1)).toMatchObject({
      name: 'Dana',
      persona: null,
      pv: 3,
      storage: null,
      programs: [],
    });
    expect(carlIn(joined)).toMatchObject({ name: 'Carl', persona: null });
    await live(dana).setPv(id, dana.dreadcastId, 2);

    await dives(bob).removeMember(id, dana.dreadcastId);
    await expect(live(dana).get(id)).rejects.toMatchObject(refused(404));
    const after = await read(alice, id);
    expect(after?.members).toHaveLength(3);
    expect(lines(after)).toEqual([
      'depart Bob Dana',
      'blessure Dana Dana 2',
      'arrivee Alice Dana',
      'debut Alice',
    ]);

    // One may leave on their own; the creator still runs the dive.
    await dives(carl).removeMember(id, carl.dreadcastId);
    expect(lines(await read(alice, id))?.[0]).toBe('depart Carl Carl');
  });

  it('is over once the dive is closed', async () => {
    const { id } = await started();
    await dives(alice).end(id);
    const closed = refused(409, 'DIVE_ENDED');
    await expect(
      dives(alice).addMember(id, dana.dreadcastId),
    ).rejects.toMatchObject(closed);
    await expect(
      dives(carl).removeMember(id, carl.dreadcastId),
    ).rejects.toMatchObject(closed);
    await expect(
      dives(carl).usablePrograms(id, carl.dreadcastId),
    ).rejects.toMatchObject(closed);
  });
});

describe('correcting the start', () => {
  const ago = (minutes: number) =>
    new Date(Date.now() - minutes * 60_000).toISOString();

  it('moves the clock, for those who run the dive', async () => {
    const { id } = await started();
    const start = ago(5);
    await expect(live(carl).setStart(id, start)).rejects.toMatchObject(
      refused(403),
    );
    const dive = await live(bob).setStart(id, start);
    expect(Date.parse(dive?.startedAt ?? '')).toBe(Date.parse(start));
    expect(lines(dive)).toEqual(['heure Bob 5', 'debut Alice']);
    expect((await live(bob).setStart(id, start))?.revision).toBe(
      dive?.revision,
    );
    expect(lines(await live(alice).setStart(id, ago(2)))?.[0]).toBe(
      'heure Alice -3',
    );
  });

  it('stays in the last hours', async () => {
    const { id } = await started();
    for (const start of [ago(-5), ago(25 * 60)]) {
      await expect(live(alice).setStart(id, start)).rejects.toMatchObject(
        refused(422),
      );
    }
    const { id: waiting } = await prepare();
    await expect(live(alice).setStart(waiting, ago(5))).rejects.toMatchObject(
      refused(409, 'DIVE_NOT_STARTED'),
    );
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
        expect.objectContaining({ persona: 'Kern', pv: 2 }),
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
      actorName: 'Alice',
      memberName: 'Carl',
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
    // Nor corrects what only the operator or a manager may.
    (tx: Parameters<Parameters<typeof withUser>[2]>[0]) =>
      tx.execute(
        sql`SELECT private.load_live(${id}::uuid, ${carl.dreadcastId}, ${ecran}::uuid, 'embarque')`,
      ),
    (tx: Parameters<Parameters<typeof withUser>[2]>[0]) =>
      tx.execute(
        sql`SELECT private.unload_live(${id}::uuid, ${carl.dreadcastId}, ${lame}::uuid)`,
      ),
    (tx: Parameters<Parameters<typeof withUser>[2]>[0]) =>
      tx.execute(
        sql`SELECT private.join_live(${id}::uuid, ${dana.dreadcastId})`,
      ),
    (tx: Parameters<Parameters<typeof withUser>[2]>[0]) =>
      tx.execute(
        sql`SELECT private.set_dive_start(${id}::uuid, now() - interval '1 hour')`,
      ),
  ]) {
    await expect(as(carl, work)).rejects.toMatchObject({ code: '42501' });
  }
  expect(
    await as(dana, (tx) =>
      tx.select().from(dive_member).where(eq(dive_member.dive_id, id)),
    ),
  ).toEqual([]);
});
