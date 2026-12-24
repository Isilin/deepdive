import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vite-plus/test';

import { withUser, type Caller } from '../../db/client.js';
import {
  crew_preset_member,
  dive,
  dive_member,
  dive_program,
} from '../../db/schema.js';
import {
  createPlayer,
  makeTestDb,
  type TestDb,
} from '../../db/testing/test-db.js';
import { makeCrewRepo } from '../crew/crew.repo.postgres.js';
import { makeDiverRepo } from '../diver/diver.repo.postgres.js';
import type { DiveRole } from '../diver/diver.rules.js';
import { makeProgramRepo } from '../program/program.repo.postgres.js';
import { makeDiveRepo } from './dive.repo.postgres.js';
import type { CreateDivePayload } from './dive.schema.js';

const user = (dreadcastId: string): Caller => ({ dreadcastId, role: 'user' });
const alice = user('10001');
const bob = user('10002');
const carl = user('10003');
const dana = user('10004');
const admin: Caller = { dreadcastId: '10009', role: 'admin' };

let testDb: TestDb;
const as = (caller: Caller) => makeDiveRepo(testDb.db, caller);
const crews = (caller: Caller) => makeCrewRepo(testDb.db, caller);
const programs = (caller: Caller) => makeProgramRepo(testDb.db, caller);

const sheet = (caller: Caller, specialties: DiveRole[]) =>
  makeDiverRepo(testDb.db, caller).saveOwn({
    persona: `P${caller.dreadcastId}`,
    avatarUrl: null,
    specialties,
    naturalUba: 230,
    equipmentUba: 30,
  });

beforeAll(async () => {
  testDb = await makeTestDb();
  await createPlayer(testDb, '10001', { name: 'Alice' });
  await createPlayer(testDb, '10002', { name: 'Bob' });
  await createPlayer(testDb, '10003', { name: 'Carl' });
  await createPlayer(testDb, '10004', { name: 'Dana' });
  await createPlayer(testDb, '10009', { name: 'Admine', role: 'admin' });
  await sheet(alice, ['chef', 'offensif']);
  await sheet(bob, ['operateur']);
  await sheet(carl, ['chef', 'eclaireur']);
}, 60_000);

afterAll(() => testDb.close());

const payload = (
  change: Partial<CreateDivePayload> = {},
): CreateDivePayload => ({
  name: 'Sous-réseau',
  scheduledAt: '2027-01-02T20:00:00.000Z',
  objective: 'Entrer',
  briefing: '',
  crewId: null,
  ...change,
});

/** Alice's dive, Bob its operator, Carl its scout. */
const team = async () => {
  const { id } = await as(alice).create(payload());
  await as(alice).addMember(id, bob.dreadcastId);
  await as(alice).addMember(id, carl.dreadcastId);
  return id;
};

const program = async (
  author: Caller,
  visibility: 'libre' | 'perso',
  name = 'Lame',
) =>
  (
    await programs(author).create({
      name,
      type: 'Killer',
      imageUrl: null,
      sourceUrl: null,
      visibility,
      version: {
        label: 'V1',
        changes: '',
        class: 2,
        classMin: null,
        classMax: null,
        variableCpu: false,
        scope: null,
        description: '',
        effect: '',
        usage: '',
        validated: true,
      },
    })
  ).id;

const refused = (status: number) => ({ status });

describe('a dive', () => {
  it('starts with its creator, in their usual places', async () => {
    const created = await as(alice).create(payload());
    expect(created).toMatchObject({
      name: 'Sous-réseau',
      scheduledAt: '2027-01-02T20:00:00+00:00',
      creator: { name: 'Alice' },
      access: { manage: true, loadAll: false, remove: true },
      members: [{ name: 'Alice', roles: ['chef', 'offensif'], programs: [] }],
    });
  });

  it('is hidden from everyone else, admins included', async () => {
    const id = await team();
    for (const other of [dana, admin]) {
      expect((await as(other).list()).map((row) => row.id)).not.toContain(id);
      await expect(as(other).get(id)).rejects.toMatchObject(refused(404));
      await expect(
        as(other).addMember(id, other.dreadcastId),
      ).rejects.toMatchObject(refused(404));
    }
    expect((await as(carl).list()).map((row) => row.id)).toContain(id);
  });

  it('is run by its creator, leader and operator', async () => {
    const id = await team();
    // Already led by Alice: Carl gets his other place.
    expect((await as(carl).get(id)).members).toMatchObject([
      { name: 'Alice' },
      { name: 'Bob', roles: ['operateur'] },
      { name: 'Carl', roles: ['eclaireur'] },
    ]);
    await expect(
      as(carl).addMember(id, dana.dreadcastId),
    ).rejects.toMatchObject(refused(403));
    await expect(
      as(carl).setRoles(id, carl.dreadcastId, ['chef']),
    ).rejects.toMatchObject(refused(403));
    await expect(
      as(carl).removeMember(id, bob.dreadcastId),
    ).rejects.toMatchObject(refused(403));

    // Dana has no sheet: she still joins.
    const { members } = await as(bob).addMember(id, dana.dreadcastId);
    expect(members.at(-1)).toMatchObject({
      name: 'Dana',
      diver: null,
      roles: [],
    });
    await expect(as(bob).addMember(id, '99999')).rejects.toMatchObject(
      refused(422),
    );
    await expect(as(bob).remove(id)).rejects.toMatchObject(refused(403));
    await as(alice).remove(id);
    await expect(as(bob).get(id)).rejects.toMatchObject(refused(404));
  });

  it('lets a member leave, and its creator keep it from outside', async () => {
    const id = await team();
    await as(carl).removeMember(id, carl.dreadcastId);
    await expect(as(carl).get(id)).rejects.toMatchObject(refused(404));
    await as(alice).removeMember(id, alice.dreadcastId);
    expect(await as(alice).get(id)).toMatchObject({
      access: { manage: true },
      members: [{ name: 'Bob' }],
    });
  });

  it('refuses a correction made from an old page', async () => {
    const id = await team();
    const { updatedAt } = await as(bob).get(id);
    const change = { ...payload({ name: 'Autre' }), updatedAt };
    expect(await as(bob).update(id, change)).toMatchObject({ name: 'Autre' });
    await expect(as(alice).update(id, change)).rejects.toMatchObject(
      refused(409),
    );
    await expect(as(carl).update(id, change)).rejects.toMatchObject(
      refused(403),
    );
  });
});

describe('loadouts', () => {
  it('are chosen by the diver and the operator alone', async () => {
    const id = await team();
    const shared = await program(alice, 'libre');
    const load = (caller: Caller, target: Caller) =>
      as(caller).load(id, target.dreadcastId, shared, 'embarque');

    await load(carl, carl);
    const loaded = await load(bob, alice);
    expect(loaded.members).toMatchObject([
      { programs: [{ name: 'Lame', class: 2, location: 'embarque' }] },
      { programs: [] },
      { programs: [{ name: 'Lame' }] },
    ]);
    // The leader runs the team, not the implants of the others.
    await expect(load(alice, carl)).rejects.toMatchObject(refused(403));
    await expect(
      as(alice).unload(id, carl.dreadcastId, shared),
    ).rejects.toMatchObject(refused(403));
    await expect(load(bob, dana)).rejects.toMatchObject(refused(404));
    await expect(load(bob, bob)).rejects.toMatchObject(refused(422));

    const moved = await as(bob).load(id, carl.dreadcastId, shared, 'stocke');
    expect(moved.members[2]?.programs).toMatchObject([{ location: 'stocke' }]);
    const left = await as(carl).unload(id, carl.dreadcastId, shared);
    expect(left.members[2]?.programs).toEqual([]);
  });

  it('do not reveal personal programs to the operator', async () => {
    const id = await team();
    const secret = await program(carl, 'perso', 'Secret');
    expect(await as(carl).usablePrograms(id, carl.dreadcastId)).toContain(
      secret,
    );
    expect(await as(bob).usablePrograms(id, carl.dreadcastId)).not.toContain(
      secret,
    );
    await expect(
      as(bob).load(id, carl.dreadcastId, secret, 'embarque'),
    ).rejects.toMatchObject(refused(404));
    // One's own personal program is not for the others either.
    await expect(
      as(alice).load(id, alice.dreadcastId, secret, 'embarque'),
    ).rejects.toMatchObject(refused(404));

    // Brought by its owner, the team sees it and the operator can move it.
    await as(carl).load(id, carl.dreadcastId, secret, 'stocke');
    const seen = await as(bob).load(id, carl.dreadcastId, secret, 'embarque');
    expect(seen.members[2]?.programs).toMatchObject([
      { name: 'Secret', location: 'embarque', usable: true, readable: false },
    ]);
  });

  it('say when an author took a program back', async () => {
    const id = await team();
    const given = await program(alice, 'perso', 'Prêté');
    await expect(
      as(carl).load(id, carl.dreadcastId, given, 'embarque'),
    ).rejects.toMatchObject(refused(404));
    await programs(alice).give(given, carl.dreadcastId);
    await as(carl).load(id, carl.dreadcastId, given, 'embarque');
    await programs(alice).takeBack(given, carl.dreadcastId);
    expect((await as(carl).get(id)).members[2]?.programs).toMatchObject([
      { name: 'Prêté', usable: false, readable: false },
    ]);
  });

  it('wait while a diver holds the operator’s place', async () => {
    const id = await team();
    const shared = await program(alice, 'libre');
    await as(carl).load(id, carl.dreadcastId, shared, 'embarque');
    const operator = await as(alice).setRoles(id, carl.dreadcastId, [
      'operateur',
    ]);
    expect(operator.members[2]?.programs).toEqual([]);
    const diver = await as(alice).setRoles(id, carl.dreadcastId, ['soutien']);
    expect(diver.members[2]?.programs).toHaveLength(1);
  });
});

describe('crews', () => {
  const members = [
    { dreadcastId: '10003', roles: ['chef', 'mobilite'] as DiveRole[] },
    { dreadcastId: '10001', roles: ['soutien'] as DiveRole[] },
  ];

  it('belong to their owner', async () => {
    const crew = await crews(alice).create({ name: 'Habituels', members });
    expect(crew).toMatchObject({
      name: 'Habituels',
      members: [
        { name: 'Carl', persona: 'P10003', roles: ['chef', 'mobilite'] },
        { name: 'Alice', roles: ['soutien'] },
      ],
    });
    expect(await crews(bob).list()).toEqual([]);
    for (const attempt of [
      crews(bob).update(crew.id, { name: 'Volée', members }),
      crews(bob).remove(crew.id),
      as(bob).create(payload({ crewId: crew.id })),
    ]) {
      await expect(attempt).rejects.toMatchObject(refused(404));
    }
    const changed = await crews(alice).update(crew.id, {
      name: 'Duo',
      members: members.slice(1),
    });
    expect(changed).toMatchObject({
      name: 'Duo',
      members: [{ name: 'Alice' }],
    });
    await expect(
      crews(alice).update(crew.id, {
        name: 'Duo',
        members: [{ dreadcastId: '99999', roles: [] }],
      }),
    ).rejects.toMatchObject(refused(422));
    await crews(alice).remove(crew.id);
    expect(await crews(alice).list()).toEqual([]);
  });

  it('start a dive, or join one without removing anyone', async () => {
    const crew = await crews(alice).create({ name: 'Habituels', members });
    const started = await as(alice).create(payload({ crewId: crew.id }));
    expect(started.members).toMatchObject([
      { name: 'Carl', roles: ['chef', 'mobilite'] },
      { name: 'Alice', roles: ['soutien'] },
    ]);

    const id = await team();
    const joined = await as(alice).applyCrew(id, crew.id);
    expect(joined.members).toMatchObject([
      { name: 'Alice', roles: ['soutien'] },
      { name: 'Bob', roles: ['operateur'] },
      { name: 'Carl', roles: ['chef', 'mobilite'] },
    ]);
    // Bob's own crew takes his place away, and still goes through.
    const demoting = await crews(bob).create({
      name: 'Sans opérateur',
      members: [
        { dreadcastId: '10002', roles: ['soutien'] },
        { dreadcastId: '10004', roles: ['eclaireur'] },
      ],
    });
    const demoted = await as(bob).applyCrew(id, demoting.id);
    expect(demoted.access.manage).toBe(false);
    expect(demoted.members).toHaveLength(4);
  });
});

/** The database refuses on its own, whatever the repository checks. */
describe('row level security', () => {
  it('stops an outsider and a plain member', async () => {
    const id = await team();
    const shared = await program(alice, 'libre');
    const row = { dive_id: id, program_id: shared, location: 'embarque' };
    const attempts = [
      withUser(testDb.db, dana, (tx) =>
        tx.insert(dive_member).values({ dive_id: id, player_id: '10004' }),
      ),
      withUser(testDb.db, carl, (tx) =>
        tx.insert(dive_member).values({ dive_id: id, player_id: '10004' }),
      ),
      withUser(testDb.db, carl, (tx) =>
        tx.insert(dive_program).values({ ...row, player_id: '10001' }),
      ),
      withUser(testDb.db, dana, (tx) =>
        tx
          .insert(dive)
          .values({ id: crypto.randomUUID(), name: 'X', created_by: '10001' }),
      ),
    ];
    for (const attempt of attempts) {
      await expect(attempt).rejects.toMatchObject({ code: '42501' });
    }
    expect(
      await withUser(testDb.db, carl, (tx) =>
        tx
          .update(dive_member)
          .set({ roles: ['chef'] })
          .where(eq(dive_member.dive_id, id))
          .returning(),
      ),
    ).toEqual([]);
    expect(
      await withUser(testDb.db, dana, (tx) => tx.select().from(dive_program)),
    ).toEqual([]);
    expect(
      await withUser(testDb.db, dana, (tx) =>
        tx.select().from(crew_preset_member),
      ),
    ).toEqual([]);
  });
});
