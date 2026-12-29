import { and, eq, sql } from 'drizzle-orm';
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
  createSheet,
  createTrust,
  makeTestDb,
  type TestDb,
} from '../../db/testing/test-db.js';
import { makeCrewRepo } from '../crew/crew.repo.postgres.js';
import { makeDiverRepo } from '../diver/diver.repo.postgres.js';
import type { DiveRole, ProfileRole } from '../diver/diver.rules.js';
import { makeInvitationRepo } from '../invitation/invitation.repo.postgres.js';
import { makeProgramRepo } from '../program/program.repo.postgres.js';
import { makeDiveRepo } from './dive.repo.postgres.js';
import type { CreateDivePayload, DiveDetail } from './dive.schema.js';

const user = (dreadcastId: string): Caller => ({ dreadcastId, role: 'user' });
const alice = user('10001');
const bob = user('10002');
const carl = user('10003');
const dana = user('10004');
const eve = user('10005');
const admin: Caller = { dreadcastId: '10009', role: 'admin' };

let testDb: TestDb;
const as = (caller: Caller) => makeDiveRepo(testDb.db, caller);
const crews = (caller: Caller) => makeCrewRepo(testDb.db, caller);
const programs = (caller: Caller) => makeProgramRepo(testDb.db, caller);

const sheet = (caller: Caller, role: ProfileRole) =>
  createSheet(testDb, caller, { persona: `P${caller.dreadcastId}`, role });

beforeAll(async () => {
  testDb = await makeTestDb();
  await createPlayer(testDb, '10001', { name: 'Alice' });
  await createPlayer(testDb, '10002', { name: 'Bob' });
  await createPlayer(testDb, '10003', { name: 'Carl' });
  await createPlayer(testDb, '10004', { name: 'Dana' });
  await createPlayer(testDb, '10005', { name: 'Eve' });
  await createPlayer(testDb, '10009', { name: 'Admine', role: 'admin' });
  await createTrust(testDb, ['10001', '10002', '10003', '10004', '10005']);
  await sheet(alice, 'offensif');
  await sheet(bob, 'operateur');
  await sheet(carl, 'eclaireur');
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

/** Alice's dive, which she leads, Bob its operator, Carl its scout. */
const team = async () => {
  const { id } = await as(alice).create(payload());
  await as(alice).setRoles(id, alice.dreadcastId, ['chef', 'offensif']);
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

describe('profiles', () => {
  const divers = (caller: Caller) => makeDiverRepo(testDb.db, caller);
  const loadout = (dive: DiveDetail, { dreadcastId }: Caller) => {
    const member = dive.members.find((m) => m.dreadcastId === dreadcastId);
    return {
      profile: member?.profile?.name,
      bonus: member?.diver?.equipmentUba,
      programs: member?.programs.map(({ name }) => name),
    };
  };
  /** Eve has a favorite and a profile for support, each with its program. */
  const profiles = async () => {
    const blade = await program(alice, 'libre', 'Fil');
    const shield = await program(alice, 'libre', 'Rempart');
    await divers(eve).save(eve.dreadcastId, { naturalUba: 200 });
    for (const { id } of (await divers(eve).get(eve.dreadcastId)).profiles) {
      await divers(eve).removeProfile(eve.dreadcastId, id);
    }
    const add = (name: string, role: ProfileRole, id: string, bonus: number) =>
      divers(eve).saveProfile(eve.dreadcastId, null, {
        name,
        role,
        equipmentUba: bonus,
        isFavorite: false,
        programs: [{ id, location: 'embarque' }],
      });
    await add('Assaut', 'offensif', blade, 40);
    const sheet = await add('Appui', 'soutien', shield, 80);
    return { blade, shield, saved: sheet.profiles };
  };

  it('bring the favorite, or the one for the post', async () => {
    await profiles();
    const id = await team();
    const joined = await as(alice).addMember(id, eve.dreadcastId);
    expect(joined.members.at(-1)).toMatchObject({
      roles: ['offensif'],
      profile: null,
      diver: { naturalUba: 200, equipmentUba: 40 },
      programs: [{ name: 'Fil' }],
    });
    expect(loadout(await as(eve).get(id), eve).profile).toBe('Assaut');

    await as(alice).setRoles(id, eve.dreadcastId, ['soutien']);
    expect(loadout(await as(bob).get(id), eve)).toEqual({
      profile: 'Appui',
      bonus: 80,
      programs: ['Rempart'],
    });
    // No profile for it: back to the favorite.
    await as(alice).setRoles(id, eve.dreadcastId, ['mobilite']);
    expect(loadout(await as(eve).get(id), eve).programs).toEqual(['Fil']);
  });

  it('leave a loadout made by hand as it is', async () => {
    const { shield, blade, saved } = await profiles();
    const id = await team();
    await as(alice).addMember(id, eve.dreadcastId);
    await as(eve).load(id, eve.dreadcastId, shield, 'stocke');
    await as(alice).setRoles(id, eve.dreadcastId, ['soutien']);
    expect(loadout(await as(eve).get(id), eve)).toMatchObject({
      profile: 'Assaut',
      programs: ['Fil', 'Rempart'],
    });
    const [favorite] = saved;
    await divers(eve).saveProfile(eve.dreadcastId, favorite?.id ?? '', {
      name: 'Assaut',
      role: 'offensif',
      equipmentUba: 50,
      isFavorite: true,
      programs: [],
    });
    // The equipment follows, not the programs.
    expect(loadout(await as(eve).get(id), eve)).toEqual({
      profile: 'Assaut',
      bonus: 50,
      programs: ['Fil', 'Rempart'],
    });
    await as(eve).unload(id, eve.dreadcastId, blade);
  });

  it('are followed by the dives to come, and picked by hand', async () => {
    const { shield, saved } = await profiles();
    const [favorite, other] = saved;
    const id = await team();
    await as(alice).addMember(id, eve.dreadcastId);
    await divers(eve).saveProfile(eve.dreadcastId, favorite?.id ?? '', {
      name: 'Assaut lourd',
      role: 'offensif',
      equipmentUba: 60,
      isFavorite: true,
      programs: [{ id: shield, location: 'stocke' }],
    });
    expect(loadout(await as(eve).get(id), eve)).toEqual({
      profile: 'Assaut lourd',
      bonus: 60,
      programs: ['Rempart'],
    });
    const pick = (caller: Caller, profileId = other?.id ?? '') =>
      as(caller).applyProfile(id, eve.dreadcastId, profileId);
    const picked = await pick(bob);
    expect(picked.members.find((m) => m.name === 'Eve')?.profile).toMatchObject(
      { name: 'Appui', isFavorite: false },
    );
    await expect(pick(alice)).rejects.toMatchObject(refused(403));
    const [own] = (await divers(carl).get(carl.dreadcastId)).profiles;
    await expect(pick(eve, own?.id)).rejects.toMatchObject(refused(404));

    // Gone: back to the favorite.
    await divers(eve).removeProfile(eve.dreadcastId, other?.id ?? '');
    expect(loadout(await as(eve).get(id), eve).profile).toBe('Assaut lourd');
  });
});

describe('a dive', () => {
  it('starts with its creator, in the post of their favorite', async () => {
    const created = await as(alice).create(payload());
    expect(created).toMatchObject({
      name: 'Sous-réseau',
      scheduledAt: '2027-01-02T20:00:00+00:00',
      creator: { name: 'Alice' },
      access: { manage: true, loadAll: false, remove: true },
      members: [{ name: 'Alice', roles: ['offensif'], programs: [] }],
    });
  });

  it('is hidden from everyone else', async () => {
    const id = await team();
    expect((await as(dana).list()).map((row) => row.id)).not.toContain(id);
    await expect(as(dana).get(id)).rejects.toMatchObject(refused(404));
    await expect(
      as(dana).addMember(id, dana.dreadcastId),
    ).rejects.toMatchObject(refused(404));
    expect(await as(carl).list()).toContainEqual(
      expect.objectContaining({ id, isOwn: true }),
    );
  });

  it('is read by an admin, who changes nothing in it', async () => {
    const id = await team();
    expect(await as(admin).list()).toContainEqual(
      expect.objectContaining({ id, isOwn: false }),
    );
    const { access, updatedAt, members } = await as(admin).get(id);
    expect(access).toEqual({
      manage: false,
      loadAll: false,
      remove: false,
      observe: false,
    });
    expect(members).toHaveLength(3);
    const shared = await program(alice, 'libre');
    for (const attempt of [
      as(admin).addMember(id, admin.dreadcastId),
      as(admin).setRoles(id, carl.dreadcastId, ['soutien']),
      as(admin).removeMember(id, carl.dreadcastId),
      as(admin).load(id, carl.dreadcastId, shared, 'embarque'),
      as(admin).update(id, { ...payload(), updatedAt }),
      as(admin).remove(id),
      as(admin).end(id),
    ]) {
      await expect(attempt).rejects.toMatchObject(refused(403));
    }
    // The database holds on its own.
    await expect(
      withUser(testDb.db, admin, (tx) =>
        tx.execute(
          sql`SELECT private.give_places(${id}::uuid, '10003', '{chef}'::text[])`,
        ),
      ),
    ).rejects.toMatchObject({ code: '42501' });
  });

  it('shows the names of the players, never their personas', async () => {
    const id = await team();
    for (const caller of [alice, bob, carl]) {
      expect(JSON.stringify(await as(caller).get(id))).not.toMatch(/P1000\d/);
      expect(JSON.stringify(await as(caller).list())).not.toMatch(/P1000\d/);
    }
  });

  it('is run by its creator, leader and operator', async () => {
    const id = await team();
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
    // Only the operator is left: nobody takes the lead.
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

describe('the lead', () => {
  const rolesIn = (dive: Awaited<ReturnType<ReturnType<typeof as>['get']>>) =>
    Object.fromEntries(dive.members.map(({ name, roles }) => [name, roles]));

  it('goes from hand to hand', async () => {
    const id = await team();
    expect(
      rolesIn(
        await as(bob).setRoles(id, carl.dreadcastId, ['chef', 'eclaireur']),
      ),
    ).toEqual({
      Alice: ['offensif'],
      Bob: ['operateur'],
      Carl: ['chef', 'eclaireur'],
    });
  });

  it('is passed on by whoever gives it up', async () => {
    const id = await team();
    const alone = (successor?: string) =>
      as(alice).setRoles(id, alice.dreadcastId, ['offensif'], successor);
    const needed = { status: 422, code: 'LEADER_NEEDED' };
    await expect(alone()).rejects.toMatchObject(needed);
    // The operator is not a diver, and Dana is not in the team.
    await expect(alone(bob.dreadcastId)).rejects.toMatchObject(needed);
    await expect(alone(dana.dreadcastId)).rejects.toMatchObject(needed);
    expect(rolesIn(await alone(carl.dreadcastId))).toMatchObject({
      Alice: ['offensif'],
      Carl: ['chef', 'eclaireur'],
    });

    // Carl, who runs the dive by this place alone, becomes its operator.
    expect(
      rolesIn(
        await as(carl).setRoles(
          id,
          carl.dreadcastId,
          ['operateur'],
          alice.dreadcastId,
        ),
      ),
    ).toMatchObject({ Alice: ['chef', 'offensif'], Carl: ['operateur'] });
  });

  it('is passed on by whoever leaves', async () => {
    const id = await team();
    await as(alice).setRoles(id, carl.dreadcastId, ['chef']);
    await expect(
      as(carl).removeMember(id, carl.dreadcastId),
    ).rejects.toMatchObject(refused(422));
    await as(carl).removeMember(id, carl.dreadcastId, alice.dreadcastId);
    expect(rolesIn(await as(alice).get(id))).toEqual({
      Alice: ['chef', 'offensif'],
      Bob: ['operateur'],
    });
  });

  it('stays free when nobody can take it', async () => {
    const id = await team();
    await as(alice).removeMember(id, carl.dreadcastId);
    expect(
      rolesIn(await as(alice).setRoles(id, alice.dreadcastId, [])),
    ).toEqual({ Alice: [], Bob: ['operateur'] });
  });

  it('is held by one member, even in the database', async () => {
    const id = await team();
    for (const roles of [
      ['chef'],
      ['soutien', 'defensif'],
      ['operateur', 'soutien'],
    ]) {
      await expect(
        withUser(testDb.db, alice, (tx) =>
          tx
            .update(dive_member)
            .set({ roles })
            .where(
              and(
                eq(dive_member.dive_id, id),
                eq(dive_member.player_id, carl.dreadcastId),
              ),
            ),
        ),
      ).rejects.toMatchObject({
        code: roles[0] === 'chef' ? '23505' : '23514',
      });
    }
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
        { name: 'Carl', roles: ['chef', 'mobilite'] },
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
    await makeInvitationRepo(testDb.db, carl).answerCrew(crew.id, true);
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
    // It has no leader: the dive keeps its own.
    expect(demoted.members).toMatchObject([
      { name: 'Alice', roles: ['soutien'] },
      { name: 'Bob', roles: ['soutien'] },
      { name: 'Carl', roles: ['chef', 'mobilite'] },
      { name: 'Dana', roles: ['eclaireur'] },
    ]);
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
    // Bob's team asks her: she reads that one only.
    const teams = await withUser(testDb.db, dana, (tx) =>
      tx.select().from(crew_preset_member),
    );
    expect(teams.map((member) => member.player_id)).toEqual(['10002', '10004']);
  });
});

describe('a dive like another', () => {
  const taken = (dive: DiveDetail, { dreadcastId }: Caller) =>
    dive.members
      .find((member) => member.dreadcastId === dreadcastId)
      ?.programs.map(({ name, location }) => `${name} ${location}`);
  const places = ({ members }: DiveDetail) =>
    members.map(({ name, roles }) => [name, roles]);
  const answers = (caller: Caller) => makeInvitationRepo(testDb.db, caller);

  it('brings the team back in its places, with its loadouts', async () => {
    const source = await team();
    const kept = await program(alice, 'libre', 'Gardé');
    const lost = await program(carl, 'perso', 'Repris');
    await programs(carl).give(lost, alice.dreadcastId);
    await as(alice).load(source, alice.dreadcastId, kept, 'embarque');
    await as(alice).load(source, alice.dreadcastId, lost, 'embarque');
    await as(carl).load(source, carl.dreadcastId, kept, 'stocke');
    await programs(carl).takeBack(lost, alice.dreadcastId);

    const next = await as(alice).create(payload({ sourceId: source }));
    expect(places(next)).toEqual(places(await as(alice).get(source)));
    expect(next.guests).toEqual([]);
    // What its author took back stays behind.
    expect(taken(next, alice)).toEqual(['Gardé embarque']);
    expect(taken(next, carl)).toEqual(['Gardé stocke']);
    // The former dive is as it was.
    expect(taken(await as(alice).get(source), alice)).toHaveLength(2);
  });

  it('asks those who must be, who find their loadout on accepting', async () => {
    const stranger = user('10006');
    await createPlayer(testDb, stranger.dreadcastId, { name: 'Fanny' });
    const source = await team();
    await as(alice).addMember(source, stranger.dreadcastId);
    await answers(stranger).answerDive(source, true);
    await as(alice).setRoles(source, stranger.dreadcastId, ['soutien']);
    const blade = await program(alice, 'libre', 'Rappel');
    await as(stranger).load(source, stranger.dreadcastId, blade, 'embarque');

    const { id, members, guests } = await as(alice).create(
      payload({ sourceId: source }),
    );
    expect(members).toHaveLength(3);
    expect(guests).toMatchObject([{ name: 'Fanny', roles: ['soutien'] }]);
    await answers(stranger).answerDive(id, true);
    const joined = await as(alice).get(id);
    expect(places(joined).at(-1)).toEqual(['Fanny', ['soutien']]);
    expect(taken(joined, stranger)).toEqual(['Rappel embarque']);

    // Its source deleted, an invitation still holds.
    const { id: orphan } = await as(alice).create(
      payload({ sourceId: source }),
    );
    await as(alice).remove(source);
    await answers(stranger).answerDive(orphan, true);
    expect(taken(await as(alice).get(orphan), stranger)).toEqual([]);
  });

  it('is for those who run the former one', async () => {
    const source = await team();
    for (const caller of [carl, dana]) {
      await expect(
        as(caller).create(payload({ sourceId: source })),
      ).rejects.toMatchObject(refused(404));
    }
    const next = await as(bob).create(payload({ sourceId: source }));
    expect(next.creator?.name).toBe('Bob');
    expect(next.members).toHaveLength(3);
  });
});
