import { sql } from 'drizzle-orm';
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
} from 'vite-plus/test';

import { withUser, type Caller } from '../../db/client.js';
import { dive_member, dive_observer, trusted_player } from '../../db/schema.js';
import {
  createPlayer,
  makeTestDb,
  type TestDb,
} from '../../db/testing/test-db.js';
import { makeCrewRepo } from '../crew/crew.repo.postgres.js';
import { makeDiveRepo } from '../dive/dive.repo.postgres.js';
import type { DiveRole } from '../diver/diver.rules.js';
import { makeLiveRepo } from '../live/live.repo.postgres.js';
import { makeInvitationRepo } from './invitation.repo.postgres.js';

const user = (dreadcastId: string): Caller => ({ dreadcastId, role: 'user' });
const alice = user('10001');
const bob = user('10002');
const carl = user('10003');
const admin: Caller = { dreadcastId: '10009', role: 'admin' };

let testDb: TestDb;
const dives = (caller: Caller) => makeDiveRepo(testDb.db, caller);
const crews = (caller: Caller) => makeCrewRepo(testDb.db, caller);
const live = (caller: Caller) => makeLiveRepo(testDb.db, caller);
const asked = (caller: Caller) => makeInvitationRepo(testDb.db, caller);

beforeAll(async () => {
  testDb = await makeTestDb();
  await createPlayer(testDb, '10001', { name: 'Alice' });
  await createPlayer(testDb, '10002', { name: 'Bob' });
  await createPlayer(testDb, '10003', { name: 'Carl' });
  await createPlayer(testDb, '10009', { name: 'Admine', role: 'admin' });
}, 60_000);

beforeEach(() =>
  testDb.admin.exec(
    'DELETE FROM public.dive; DELETE FROM public.crew_preset; DELETE FROM public.trusted_player;',
  ),
);

afterAll(() => testDb.close());

const refused = (status: number, code?: string) => ({
  status,
  ...(code && { body: { code } }),
});
const closed = refused(409, 'INVITATION_CLOSED');

const prepare = async (crewId: string | null = null) =>
  (
    await dives(alice).create({
      name: 'Sous-réseau',
      scheduledAt: null,
      objective: 'Entrer',
      briefing: 'Par le conduit',
      crewId,
    })
  ).id;

const names = async (id: string) =>
  (await dives(alice).get(id)).members.map(({ name }) => name);
const guests = async (id: string) =>
  (await dives(alice).get(id)).guests.map(
    ({ name, status }) => `${name} ${status}`,
  );

describe('an observer', () => {
  const watch = async () => {
    const id = await prepare();
    await dives(alice).addObserver(id, bob.dreadcastId);
    await asked(bob).answerDive(id, true);
    return id;
  };

  it('reads the dive once they accept, outside the team', async () => {
    const id = await prepare();
    const { guests: invited } = await dives(alice).addObserver(
      id,
      bob.dreadcastId,
    );
    expect(invited).toMatchObject([
      { name: 'Bob', roles: [], isObserver: true, status: 'pending' },
    ]);
    // The launch does not end it, unlike one to dive.
    await live(alice).start(id);
    expect((await asked(bob).list()).dives).toMatchObject([
      { id, isObserver: true },
    ]);
    await expect(dives(bob).get(id)).rejects.toMatchObject(refused(404));
    await asked(bob).answerDive(id, true);

    const seen = await dives(bob).get(id);
    expect(seen).toMatchObject({
      briefing: 'Par le conduit',
      access: { manage: false, loadAll: false, remove: false, observe: true },
      observers: [{ name: 'Bob' }],
      guests: [],
    });
    expect(seen.members.map(({ name }) => name)).toEqual(['Alice']);
    expect(await live(bob).get(id)).toMatchObject({
      members: [{ name: 'Alice', persona: null }],
      observers: [{ name: 'Bob' }],
      isShared: false,
    });
    expect(await dives(bob).list()).toMatchObject([
      { id, isOwn: true, isObserved: true },
    ]);
    expect(await dives(alice).list()).toMatchObject([
      { id, isOwn: true, isObserved: false },
    ]);
  });

  it('changes nothing', async () => {
    const id = await watch();
    await dives(alice).addMember(id, alice.dreadcastId);
    await live(alice).start(id);
    const forbidden = refused(403);
    for (const attempt of [
      () => live(bob).setPv(id, alice.dreadcastId, 1),
      () => live(bob).reset(id),
      () => dives(bob).end(id),
      () => dives(bob).share(id),
      () => dives(bob).addMember(id, carl.dreadcastId),
      () => dives(bob).addObserver(id, carl.dreadcastId),
      () => dives(bob).removeObserver(id, alice.dreadcastId),
    ]) {
      await expect(attempt()).rejects.toMatchObject(forbidden);
    }
    await expect(live(bob).setPv(id, bob.dreadcastId, 1)).rejects.toMatchObject(
      refused(404),
    );
    // Nor by going around the API.
    await expect(
      withUser(testDb.db, bob, (tx) =>
        tx.execute(sql`SELECT private.log_live(${id}::uuid, 'fin')`),
      ),
    ).rejects.toMatchObject({ code: '42501' });
    await expect(
      withUser(testDb.db, carl, (tx) =>
        tx.insert(dive_observer).values({ dive_id: id, player_id: '10003' }),
      ),
    ).rejects.toMatchObject({ code: '42501' });
    expect(
      await withUser(testDb.db, carl, (tx) => tx.select().from(dive_observer)),
    ).toEqual([]);
  });

  it('leaves, or is removed', async () => {
    const id = await watch();
    const before = (await dives(alice).get(id)).updatedAt;
    await dives(bob).removeObserver(id, bob.dreadcastId);
    await expect(dives(bob).get(id)).rejects.toMatchObject(refused(404));
    expect((await dives(alice).get(id)).updatedAt).toBe(before);

    await dives(alice).addObserver(id, bob.dreadcastId);
    await asked(bob).answerDive(id, true);
    await dives(alice).removeObserver(id, bob.dreadcastId);
    expect((await dives(alice).get(id)).observers).toEqual([]);
    await dives(alice).remove(id);
  });

  it('may be asked to dive, and then no longer watches', async () => {
    const id = await watch();
    await dives(alice).addMember(id, bob.dreadcastId);
    expect((await dives(alice).get(id)).observers).toHaveLength(1);
    await asked(bob).answerDive(id, true);
    const seen = await dives(bob).get(id);
    expect(seen.access.observe).toBe(false);
    expect(seen.observers).toEqual([]);
    expect(await names(id)).toEqual(['Alice', 'Bob']);
    await expect(
      dives(alice).addObserver(id, bob.dreadcastId),
    ).rejects.toMatchObject(refused(422));
    await expect(
      dives(alice).addObserver(id, alice.dreadcastId),
    ).rejects.toMatchObject(refused(422));
  });

  it('comes at once when they trust who asks', async () => {
    const id = await prepare();
    await asked(bob).trust(alice.dreadcastId);
    const { observers, guests: invited } = await dives(alice).addObserver(
      id,
      bob.dreadcastId,
    );
    expect(observers).toMatchObject([{ name: 'Bob' }]);
    expect(invited).toEqual([]);
  });
});

describe('an invitation to a dive', () => {
  it('waits for the answer, and says little until then', async () => {
    const id = await prepare();
    const invited = await dives(alice).addMember(id, bob.dreadcastId);
    expect(invited.members).toHaveLength(1);
    expect(invited.guests).toMatchObject([{ name: 'Bob', status: 'pending' }]);

    await expect(dives(bob).get(id)).rejects.toMatchObject(refused(404));
    const { dives: waiting } = await asked(bob).list();
    expect(waiting).toEqual([
      {
        id,
        name: 'Sous-réseau',
        scheduledAt: null,
        startedAt: null,
        objective: 'Entrer',
        invitedBy: 'Alice',
        roles: [],
        isObserver: false,
        members: [{ dreadcastId: '10001', name: 'Alice', roles: [] }],
      },
    ]);
    expect((await asked(carl).list()).dives).toEqual([]);

    await asked(bob).answerDive(id, true);
    expect(await names(id)).toEqual(['Alice', 'Bob']);
    expect(await guests(id)).toEqual([]);
    expect((await asked(bob).list()).dives).toEqual([]);
    // Once is enough.
    await expect(asked(bob).answerDive(id, true)).rejects.toMatchObject(closed);
  });

  it('is declined, sent again, then taken back', async () => {
    const id = await prepare();
    await dives(alice).addMember(id, bob.dreadcastId);
    await asked(bob).answerDive(id, false);
    expect(await guests(id)).toEqual(['Bob declined']);
    await expect(asked(bob).answerDive(id, true)).rejects.toMatchObject(closed);

    await dives(alice).addMember(id, bob.dreadcastId);
    expect(await guests(id)).toEqual(['Bob pending']);
    await dives(alice).cancelInvitation(id, bob.dreadcastId);
    expect(await guests(id)).toEqual([]);
    await expect(asked(bob).answerDive(id, true)).rejects.toMatchObject(closed);
  });

  it('is told to those who run the dive alone', async () => {
    await asked(bob).trust(alice.dreadcastId);
    const id = await prepare();
    await dives(alice).addMember(id, bob.dreadcastId);
    await dives(alice).addMember(id, carl.dreadcastId);
    expect((await dives(bob).get(id)).guests).toEqual([]);
    expect((await dives(admin).get(id)).guests).toHaveLength(1);
    for (const attempt of [
      dives(bob).cancelInvitation(id, carl.dreadcastId),
      dives(bob).setLateJoin(id, true),
    ]) {
      await expect(attempt).rejects.toMatchObject(refused(403));
    }
  });

  it('ends with the launch, unless the dive takes latecomers', async () => {
    const id = await prepare();
    await dives(alice).addMember(id, bob.dreadcastId);
    await live(alice).start(id);
    expect(await guests(id)).toEqual(['Bob expired']);
    expect((await asked(bob).list()).dives).toEqual([]);
    await expect(asked(bob).answerDive(id, true)).rejects.toMatchObject(closed);

    const open = await dives(alice).setLateJoin(id, true);
    expect(open).toMatchObject({
      lateJoin: true,
      guests: [{ status: 'pending' }],
    });
    await asked(bob).answerDive(id, true);
    const state = await live(bob).get(id);
    if (state === null || state === 'unchanged') {
      throw new Error('Read without a revision, it always answers');
    }
    expect(state.members.at(-1)).toMatchObject({ name: 'Bob', pv: 3 });
    expect(state.events[0]).toMatchObject({
      kind: 'arrivee',
      actorName: 'Bob',
      memberName: 'Bob',
    });
  });

  it('holds when it is sent during the dive, until it is closed', async () => {
    const id = await prepare();
    await live(alice).start(id);
    await dives(alice).addMember(id, bob.dreadcastId);
    await dives(alice).addMember(id, carl.dreadcastId);
    await asked(bob).answerDive(id, true);
    expect(await names(id)).toEqual(['Alice', 'Bob']);
    await dives(alice).end(id);
    await expect(asked(carl).answerDive(id, true)).rejects.toMatchObject(
      closed,
    );
  });
});

describe('the trust list', () => {
  it('lets someone skip the invitation to a dive', async () => {
    expect(await asked(bob).trust(alice.dreadcastId)).toEqual([
      { dreadcastId: '10001', name: 'Alice' },
    ]);
    const id = await prepare();
    await dives(alice).addMember(id, bob.dreadcastId);
    expect(await names(id)).toEqual(['Alice', 'Bob']);

    expect(await asked(bob).distrust(alice.dreadcastId)).toEqual([]);
    const next = await prepare();
    await dives(alice).addMember(next, bob.dreadcastId);
    expect(await names(next)).toEqual(['Alice']);
  });

  it('is known to its owner alone, and holds players only', async () => {
    await asked(bob).trust(alice.dreadcastId);
    expect(await asked(alice).trusted()).toEqual([]);
    for (const caller of [alice, admin]) {
      expect(
        await withUser(testDb.db, caller, (tx) =>
          tx.select().from(trusted_player),
        ),
      ).toEqual([]);
    }
    for (const id of ['99999', bob.dreadcastId]) {
      await expect(asked(bob).trust(id)).rejects.toMatchObject(refused(422));
    }
    await expect(
      withUser(testDb.db, alice, (tx) =>
        tx
          .insert(trusted_player)
          .values({ player_id: '10002', trusted_id: '10001' }),
      ),
    ).rejects.toMatchObject({ code: '42501' });
  });
});

describe('a team', () => {
  const members = [
    { dreadcastId: '10001', roles: ['soutien'] as DiveRole[] },
    { dreadcastId: '10002', roles: ['chef', 'offensif'] as DiveRole[] },
  ];
  const create = () => crews(alice).create({ name: 'Habituels', members });
  const answers = async (caller: Caller) =>
    (await crews(caller).list()).flatMap((crew) =>
      crew.members.map(({ name, status }) => `${name} ${status}`),
    );

  it('asks its members once, even those who trust its owner', async () => {
    await asked(bob).trust(alice.dreadcastId);
    const { id } = await create();
    expect(await answers(alice)).toEqual(['Alice accepted', 'Bob pending']);
    expect(await crews(bob).list()).toEqual([]);
    expect((await asked(bob).list()).crews).toMatchObject([
      { id, name: 'Habituels', owner: { name: 'Alice' }, own: 'pending' },
    ]);

    await asked(bob).answerCrew(id, true);
    expect(await crews(bob).list()).toMatchObject([{ id, own: 'accepted' }]);
    expect((await asked(bob).list()).crews).toEqual([]);

    // Changing the team does not ask again.
    await crews(alice).update(id, { name: 'Les mêmes', members });
    expect(await answers(alice)).toEqual(['Alice accepted', 'Bob accepted']);
    await expect(
      crews(bob).update(id, { name: 'Volée', members }),
    ).rejects.toMatchObject(refused(404));
  });

  it('brings those who said yes, in their places', async () => {
    const { id: crewId } = await create();
    await asked(bob).answerCrew(crewId, true);
    const id = await prepare(crewId);
    expect((await dives(bob).get(id)).members).toMatchObject([
      { name: 'Alice', roles: ['soutien'] },
      { name: 'Bob', roles: ['chef', 'offensif'] },
    ]);
  });

  it('asks the others for the dive, and gives them the place it kept', async () => {
    const { id: crewId } = await create();
    const id = await prepare(crewId);
    expect(await names(id)).toEqual(['Alice']);
    expect(await guests(id)).toEqual(['Bob pending']);
    // The lead went to someone else in the meantime.
    await dives(alice).setRoles(id, alice.dreadcastId, ['chef']);
    await asked(bob).answerDive(id, true);
    expect((await dives(bob).get(id)).members).toMatchObject([
      { name: 'Alice', roles: ['chef'] },
      { name: 'Bob', roles: ['offensif'] },
    ]);
  });

  it('leaves alone whoever declined it, until its owner asks again', async () => {
    const { id: crewId } = await create();
    await asked(bob).answerCrew(crewId, false);
    expect(await answers(alice)).toEqual(['Alice accepted', 'Bob declined']);
    expect((await asked(bob).list()).crews).toEqual([]);
    const id = await prepare(crewId);
    expect(await names(id)).toEqual(['Alice']);
    expect(await guests(id)).toEqual([]);

    await expect(
      crews(bob).inviteAgain(crewId, bob.dreadcastId),
    ).rejects.toMatchObject(refused(409));
    await crews(alice).inviteAgain(crewId, bob.dreadcastId);
    expect((await asked(bob).list()).crews).toHaveLength(1);
  });

  it('is left by its members, and read by an admin', async () => {
    const { id } = await create();
    await asked(bob).answerCrew(id, true);
    expect(await crews(admin).list()).toMatchObject([{ id, own: null }]);
    await expect(crews(admin).remove(id)).rejects.toMatchObject(refused(404));
    await crews(bob).leave(id);
    expect(await answers(alice)).toEqual(['Alice accepted']);
    expect(await crews(bob).list()).toEqual([]);
    await expect(crews(bob).leave(id)).rejects.toMatchObject(refused(404));
  });

  it('cannot be entered without its owner, nor answered for someone', async () => {
    const { id } = await create();
    await expect(asked(carl).answerCrew(id, true)).rejects.toMatchObject(
      closed,
    );
    await expect(
      withUser(testDb.db, alice, (tx) =>
        tx.execute(`UPDATE public.crew_preset_member SET status = 'accepted'`),
      ),
    ).rejects.toMatchObject({ code: '42501' });
    const dive = await prepare();
    await dives(alice).addMember(dive, bob.dreadcastId);
    await expect(
      withUser(testDb.db, bob, (tx) =>
        tx
          .insert(dive_member)
          .values({ dive_id: dive, player_id: '10002', roles: ['operateur'] }),
      ),
    ).rejects.toMatchObject({ code: '42501' });
  });
});
