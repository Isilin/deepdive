import { and, eq, sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vite-plus/test';

import { withAnon, withUser, type Caller } from '../../db/client.js';
import { dive, live_member } from '../../db/schema.js';
import {
  createPlayer,
  createSheet,
  createTrust,
  makeTestDb,
  type TestDb,
} from '../../db/testing/test-db.js';
import { makeDiveRepo } from '../dive/dive.repo.postgres.js';
import { makeLiveRepo } from '../live/live.repo.postgres.js';
import { makeRecordRepo } from './record.repo.postgres.js';
import type { SharedDive } from './record.schema.js';

const user = (dreadcastId: string): Caller => ({ dreadcastId, role: 'user' });
const alice = user('10001');
const bob = user('10002');
const carl = user('10003');
const dana = user('10004');

let testDb: TestDb;
const dives = (caller: Caller) => makeDiveRepo(testDb.db, caller);
const live = (caller: Caller) => makeLiveRepo(testDb.db, caller);
const records = () => makeRecordRepo(testDb.db);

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
  await createTrust(testDb, ['10001', '10002', '10003', '10004']);
  await createSheet(testDb, carl, { persona: 'Kern' });
}, 60_000);

afterAll(() => testDb.close());

/** Alice created it, Bob is its operator, Carl dives and is wounded once. */
const started = async () => {
  const { id } = await dives(alice).create({
    name: 'Sous-réseau',
    scheduledAt: null,
    objective: 'Un fichier',
    briefing: 'Entrée par le conduit',
    crewId: null,
  });
  await dives(alice).addMember(id, bob.dreadcastId);
  await dives(alice).setRoles(id, bob.dreadcastId, ['operateur']);
  await dives(alice).addMember(id, carl.dreadcastId);
  await live(alice).start(id);
  await live(carl).setPv(id, carl.dreadcastId, 2);
  return id;
};

const ended = async () => {
  const id = await started();
  await dives(bob).end(id);
  return id;
};

const refused = (status: number, code?: string) => ({
  status,
  ...(code && { code }),
});

const report = async (caller: Caller, id: string, text: string) =>
  dives(caller).saveReport(id, {
    report: text,
    updatedAt: (await dives(caller).get(id)).updatedAt,
  });

describe('closing', () => {
  it('is for those who run a dive under way', async () => {
    const { id: waiting } = await dives(alice).create({
      name: 'Pas encore',
      scheduledAt: null,
      objective: '',
      briefing: '',
      crewId: null,
    });
    await expect(dives(alice).end(waiting)).rejects.toMatchObject(
      refused(409, 'DIVE_NOT_STARTED'),
    );

    const id = await started();
    await expect(dives(carl).end(id)).rejects.toMatchObject(refused(403));
    await expect(dives(dana).end(id)).rejects.toMatchObject(refused(404));
    const closed = await dives(bob).end(id);
    expect(closed.endedAt).not.toBeNull();
    // Twice changes nothing.
    expect((await dives(alice).end(id)).endedAt).toBe(closed.endedAt);
    expect((await records().ofTeam(alice, id)).events).toHaveLength(3);
  });

  it('freezes everything', async () => {
    const id = await ended();
    expect(await live(alice).get(id)).toBeNull();
    const after = refused(409, 'DIVE_ENDED');
    await expect(live(alice).reset(id)).rejects.toMatchObject(after);
    await expect(live(alice).start(id)).rejects.toMatchObject(after);
    await expect(
      dives(alice).setRoles(id, carl.dreadcastId, ['chef']),
    ).rejects.toMatchObject(after);
    await expect(
      live(carl).setPv(id, carl.dreadcastId, 1),
    ).rejects.toMatchObject(refused(409, 'DIVE_NOT_STARTED'));
    await expect(
      dives(alice).addMember(id, dana.dreadcastId),
    ).rejects.toMatchObject(refused(409, 'DIVE_ENDED'));
  });

  it('holds in the database too', async () => {
    const id = await ended();
    const wounded = await withUser(testDb.db, carl, (tx) =>
      tx
        .update(live_member)
        .set({ pv: 0 })
        .where(
          and(
            eq(live_member.dive_id, id),
            eq(live_member.player_id, carl.dreadcastId),
          ),
        )
        .returning({ pv: live_member.pv }),
    );
    expect(wounded).toEqual([]);
    await withUser(testDb.db, alice, (tx) =>
      tx.execute(sql`SELECT private.reset_dive(${id}::uuid)`),
    );
    expect((await records().ofTeam(alice, id)).events).toHaveLength(3);
    await expect(
      withUser(testDb.db, alice, (tx) =>
        tx.execute(sql`SELECT private.log_live(${id}::uuid, 'debut')`),
      ),
    ).rejects.toMatchObject({ code: '42501' });
    await expect(
      withUser(testDb.db, alice, (tx) =>
        tx.update(dive).set({ ended_at: null }).where(eq(dive.id, id)),
      ),
    ).rejects.toMatchObject({ code: '42501' });
  });

  it('is undone, and the clock goes on from the same start', async () => {
    const id = await ended();
    const { startedAt, shareToken: token } = await dives(alice).share(id);
    await expect(dives(carl).reopen(id)).rejects.toMatchObject(refused(403));
    const { shareToken, ...reopened } = await dives(alice).reopen(id);
    expect(reopened).toMatchObject({
      startedAt,
      endedAt: null,
      isShared: true,
    });
    // The same link shows it live again.
    expect(shareToken).toBe(token);
    const again = await live(carl).setPv(id, carl.dreadcastId, 1);
    expect(again?.events.map(({ kind }) => kind)).toEqual([
      'blessure',
      'reprise',
      'fin',
      'blessure',
      'debut',
    ]);
  });
});

describe('the outcome', () => {
  it('is said on closing, or later, and corrected', async () => {
    const id = await started();
    await expect(dives(alice).setOutcome(id, 'echec')).rejects.toMatchObject(
      refused(409, 'DIVE_NOT_ENDED'),
    );
    expect((await dives(bob).end(id, 'repli')).outcome).toBe('repli');
    // Closed already: the second closing says nothing more.
    expect((await dives(alice).end(id, 'echec')).outcome).toBe('repli');

    const { updatedAt } = await dives(alice).get(id);
    await expect(dives(carl).setOutcome(id, 'echec')).rejects.toMatchObject(
      refused(403),
    );
    expect(await dives(alice).setOutcome(id, 'partielle')).toMatchObject({
      outcome: 'partielle',
      // Whoever is writing the report is not turned away.
      updatedAt,
    });
    expect((await records().ofTeam(carl, id)).outcome).toBe('partielle');
    expect(
      (await dives(carl).list()).find((one) => one.id === id)?.outcome,
    ).toBe('partielle');
    expect((await dives(alice).setOutcome(id, null)).outcome).toBeNull();
  });

  it('may stay unsaid', async () => {
    const id = await ended();
    expect((await records().ofTeam(carl, id)).outcome).toBeNull();
  });

  it('is forgotten when the dive goes on', async () => {
    const id = await started();
    await dives(bob).end(id, 'interrompue');
    expect((await dives(bob).reopen(id)).outcome).toBeNull();
    expect((await dives(bob).end(id)).outcome).toBeNull();
  });
});

describe('the report', () => {
  it('is written by those who run the dive, once it is closed', async () => {
    const running = await started();
    await expect(report(alice, running, 'Trop tôt')).rejects.toMatchObject(
      refused(409, 'DIVE_NOT_ENDED'),
    );
    const id = await ended();
    await expect(report(carl, id, 'Moi')).rejects.toMatchObject(refused(403));
    const { updatedAt } = await dives(alice).get(id);
    expect((await report(bob, id, 'Fichier ramené.')).report).toBe(
      'Fichier ramené.',
    );
    // Alice opened hers before Bob saved his.
    await expect(
      dives(alice).saveReport(id, { report: 'Autre', updatedAt }),
    ).rejects.toMatchObject(refused(409, 'STALE_DIVE'));
    expect((await records().ofTeam(carl, id)).report).toBe('Fichier ramené.');
  });
});

describe('the record', () => {
  it('tells the team what happened, in order', async () => {
    const id = await ended();
    const record = await records().ofTeam(carl, id);
    expect(record.members).toMatchObject([
      { key: 1, name: 'Alice', pv: 3 },
      { key: 2, name: 'Bob', roles: ['operateur'] },
      { key: 3, name: 'Carl', pv: 2 },
    ]);
    // Personas stay in the Matrix, for everyone.
    expect(JSON.stringify(record)).not.toContain('Kern');
    expect(record.events).toMatchObject([
      { kind: 'debut', actorName: 'Alice', memberKey: null, isOwn: false },
      { kind: 'blessure', memberKey: 3, value: 2, isOwn: true },
      { kind: 'fin', actorName: 'Bob' },
    ]);
  });

  it('goes past what the live screen shows', async () => {
    const id = await started();
    await testDb.admin.query(
      `INSERT INTO public.dive_event (dive_id, kind, actor_name)
       SELECT $1, 'coupe', 'Carl' FROM generate_series(1, 120)`,
      [id],
    );
    await dives(alice).end(id);
    expect((await records().ofTeam(alice, id)).events).toHaveLength(123);
  });

  it('is for the team, once the dive is closed', async () => {
    const running = await started();
    await expect(records().ofTeam(alice, running)).rejects.toMatchObject(
      refused(404),
    );
    const id = await ended();
    await expect(records().ofTeam(dana, id)).rejects.toMatchObject(
      refused(404),
    );
  });
});

describe('the link', () => {
  it('is opened and cut by those who run the dive', async () => {
    const id = await ended();
    await expect(dives(carl).share(id)).rejects.toMatchObject(refused(403));

    const { shareToken } = await dives(alice).share(id);
    expect(shareToken).toMatch(/^[\w-]{32}$/);
    expect((await dives(bob).share(id)).shareToken).toBe(shareToken);
    // The others know it is shared, not with which address.
    expect(await dives(carl).get(id)).toMatchObject({
      isShared: true,
      shareToken: null,
    });
    await expect(dives(carl).unshare(id)).rejects.toMatchObject(refused(403));

    expect(await records().byLink(shareToken!)).toMatchObject({
      live: null,
      record: { name: 'Sous-réseau' },
    });
    expect((await dives(alice).unshare(id)).isShared).toBe(false);
    await expect(records().byLink(shareToken!)).rejects.toMatchObject(
      refused(404),
    );
    expect((await dives(alice).share(id)).shareToken).not.toBe(shareToken);
  });

  it('shows nothing, then the dive under way, then its record', async () => {
    const { id } = await dives(alice).create({
      name: 'Sous-réseau',
      scheduledAt: null,
      objective: 'Un fichier',
      briefing: 'Entrée par le conduit',
      crewId: null,
    });
    await dives(alice).addMember(id, carl.dreadcastId);
    const token = (await dives(alice).share(id)).shareToken!;
    expect(await records().byLink(token)).toMatchObject({
      live: null,
      record: null,
    });

    await live(alice).start(id);
    await live(carl).setPv(id, carl.dreadcastId, 2);
    const shown = await records().byLink(token);
    expect(shown).toMatchObject({
      record: null,
      live: {
        name: 'Sous-réseau',
        members: [
          { key: 1, name: 'Alice', pv: 3, storage: null },
          { key: 2, name: 'Carl', pv: 2 },
        ],
        events: [
          { kind: 'blessure', memberKey: 2, isOwn: true },
          { kind: 'debut', memberKey: null },
        ],
      },
    });
    const text = JSON.stringify(shown);
    for (const secret of ['Kern', 'conduit', id, '10001', '10003']) {
      expect(text).not.toContain(secret);
    }

    const { revision } = shown as SharedDive;
    expect(await records().byLink(token, revision)).toBe('unchanged');
    await dives(alice).end(id);
    expect(await records().byLink(token, revision)).toMatchObject({
      live: null,
      record: { events: [{}, {}, {}] },
    });
  });

  it('shows neither the briefing nor who the players are', async () => {
    const id = await ended();
    const { shareToken } = await dives(alice).share(id);
    const shown = JSON.stringify(await records().byLink(shareToken!));
    expect(shown).toContain('Un fichier');
    expect(shown).not.toContain('conduit');
    expect(shown).not.toContain(id);
    for (const { dreadcastId } of [alice, bob, carl]) {
      expect(shown).not.toContain(dreadcastId);
    }
  });

  it('is all a visitor can read', async () => {
    const id = await ended();
    await dives(alice).share(id);
    for (const query of [
      sql`SELECT name FROM public.dive`,
      sql`SELECT kind FROM public.dive_event`,
      sql`SELECT private.dive_record(${id}::uuid)`,
      sql`SELECT private.team_record(${id}::uuid)`,
    ]) {
      await expect(
        withAnon(testDb.db, (tx) => tx.execute(query)),
      ).rejects.toMatchObject({ code: '42501' });
    }
    // Nor can a player skip the check on the team.
    await expect(
      withUser(testDb.db, dana, (tx) =>
        tx.execute(sql`SELECT private.dive_record(${id}::uuid)`),
      ),
    ).rejects.toMatchObject({ code: '42501' });
  });
});
