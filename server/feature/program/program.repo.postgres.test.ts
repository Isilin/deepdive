import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vite-plus/test';

import { withUser, type Caller } from '../../db/client.js';
import {
  program,
  program_author,
  program_grant,
  program_version,
} from '../../db/schema.js';
import {
  createPlayer,
  makeTestDb,
  type TestDb,
} from '../../db/testing/test-db.js';
import { makeProgramRepo } from './program.repo.postgres.js';
import type { CreateProgramPayload, VersionPayload } from './program.schema.js';

const author: Caller = { dreadcastId: '10001', role: 'user' };
const friend: Caller = { dreadcastId: '10002', role: 'user' };
const stranger: Caller = { dreadcastId: '10003', role: 'user' };
const admin: Caller = { dreadcastId: '10009', role: 'admin' };

let testDb: TestDb;
const as = (caller: Caller) => makeProgramRepo(testDb.db, caller);

beforeAll(async () => {
  testDb = await makeTestDb();
  await createPlayer(testDb, '10001', { name: 'Alice' });
  await createPlayer(testDb, '10002', { name: 'Bob' });
  await createPlayer(testDb, '10003', { name: 'Carl' });
  await createPlayer(testDb, '10009', { name: 'Admine', role: 'admin' });
}, 60_000);

afterAll(() => testDb.close());

const version: VersionPayload = {
  label: 'V1',
  changes: '',
  class: 2,
  classMin: 1,
  classMax: 3,
  variableCpu: true,
  scope: 'groupe',
  description: 'Accélère le groupe.',
  effect: 'x2',
  usage: '/run',
  validated: false,
};
const payload = (
  change: Partial<CreateProgramPayload> = {},
): CreateProgramPayload => ({
  name: 'Whoosh',
  type: 'Booster',
  imageUrl: null,
  sourceUrl: null,
  visibility: 'perso',
  version,
  ...change,
});
const identity = {
  name: 'Whoosh',
  type: 'Booster',
  imageUrl: null,
  sourceUrl: null,
} as const;

const names = async (caller: Caller) =>
  (await as(caller).list()).map(({ name }) => name);

describe('personal programs', () => {
  it('are seen by their authors and the divers they are given to', async () => {
    const { id } = await as(author).create(payload({ name: 'Secret' }));
    expect(await names(author)).toContain('Secret');
    for (const other of [friend, stranger]) {
      expect(await names(other)).not.toContain('Secret');
      await expect(as(other).get(id)).rejects.toMatchObject({ status: 404 });
    }
    // An admin reads it, no more.
    expect(await as(admin).get(id)).toMatchObject({
      relation: null,
      canEdit: false,
      grants: null,
    });
    for (const attempt of [
      as(admin).publish(id, version),
      as(admin).setVisibility(id, 'libre'),
      as(admin).give(id, admin.dreadcastId),
    ]) {
      await expect(attempt).rejects.toMatchObject({ status: 403 });
    }

    await as(author).give(id, friend.dreadcastId);
    await as(author).give(id, friend.dreadcastId);
    expect(await as(friend).get(id)).toMatchObject({
      relation: 'given',
      canEdit: false,
      grants: null,
    });
    expect((await as(author).get(id)).grants).toEqual([
      { dreadcastId: '10002', name: 'Bob' },
    ]);
    await expect(as(stranger).get(id)).rejects.toMatchObject({ status: 404 });

    await expect(as(friend).publish(id, version)).rejects.toMatchObject({
      status: 403,
    });
    await expect(
      as(friend).give(id, stranger.dreadcastId),
    ).rejects.toMatchObject({ status: 403 });

    await as(author).takeBack(id, friend.dreadcastId);
    expect(await names(friend)).not.toContain('Secret');
  });

  it('are given to a known player who is not an author', async () => {
    const { id } = await as(author).create(payload());
    await expect(as(author).give(id, '99999')).rejects.toMatchObject({
      status: 422,
    });
    await expect(as(author).give(id, author.dreadcastId)).rejects.toMatchObject(
      { status: 422 },
    );
  });
});

describe('shared programs', () => {
  it('are seen by all, changed by their authors and the admins', async () => {
    const { id } = await as(author).create(
      payload({ name: 'Partagé', visibility: 'libre' }),
    );
    expect(await as(stranger).get(id)).toMatchObject({
      relation: null,
      canEdit: false,
    });
    const change = { ...identity, versionNumber: 1, version };
    await expect(as(stranger).update(id, change)).rejects.toMatchObject({
      status: 403,
    });
    expect(
      await as(admin).update(id, { ...change, name: 'Corrigé' }),
    ).toMatchObject({ name: 'Corrigé', canEdit: true });

    // An admin looks after the catalogue; only authors leave it.
    await expect(as(admin).setVisibility(id, 'perso')).rejects.toMatchObject({
      status: 403,
    });
    await as(author).setVisibility(id, 'perso');
    expect((await as(admin).get(id)).canEdit).toBe(false);
  });

  it('are deleted with everything they hold', async () => {
    const { id } = await as(author).create(payload({ visibility: 'libre' }));
    await expect(as(stranger).remove(id)).rejects.toMatchObject({
      status: 403,
    });
    await as(author).remove(id);
    await expect(as(author).get(id)).rejects.toMatchObject({ status: 404 });
    const { rows } = await testDb.admin.query(
      'SELECT 1 FROM public.program_version WHERE program_id = $1',
      [id],
    );
    expect(rows).toEqual([]);
  });
});

describe('versions', () => {
  it('keep the previous ones, and correct the current one only', async () => {
    const { id } = await as(author).create(payload());
    const second = { ...version, label: 'V2', class: 3, changes: 'Plus fort.' };
    const published = await as(author).publish(id, second);
    expect(published).toMatchObject({
      versionNumber: 2,
      versionLabel: 'V2',
      class: 3,
    });
    expect(published.versions.map(({ label }) => label)).toEqual(['V2', 'V1']);

    await expect(
      as(author).update(id, { ...identity, versionNumber: 1, version }),
    ).rejects.toMatchObject({ status: 409, code: 'STALE_VERSION' });

    const corrected = await as(author).update(id, {
      ...identity,
      versionNumber: 2,
      version: { ...second, validated: true },
    });
    expect(corrected.validated).toBe(true);
    expect(corrected.versions[1]).toMatchObject({
      label: 'V1',
      class: 2,
      validated: false,
    });
  });
});

describe('authors', () => {
  it('are players or mere names, in order', async () => {
    const { id } = await as(author).create(payload());
    await as(author).setAuthors(id, [
      { name: 'Une amie' },
      { dreadcastId: '10002' },
      { dreadcastId: '10001' },
    ]);
    expect((await as(friend).get(id)).authors).toEqual([
      { name: 'Une amie', dreadcastId: null },
      { name: 'Bob', dreadcastId: '10002' },
      { name: 'Alice', dreadcastId: '10001' },
    ]);

    // One may leave, as long as another player stays.
    await as(author).setAuthors(id, [{ dreadcastId: '10002' }]);
    await expect(as(author).get(id)).rejects.toMatchObject({ status: 404 });
    await expect(
      as(friend).setAuthors(id, [{ name: 'Personne' }]),
    ).rejects.toMatchObject({ status: 422, code: 'LAST_AUTHOR' });
  });

  it('of an imported program are linked to a player by an admin', async () => {
    await testDb.admin.exec(`
      INSERT INTO public.program (id, name, type, visibility, import_key) VALUES
        ('00000000-0000-4000-8000-000000000001', 'Import 1', 'Sonde', 'libre', 'k1'),
        ('00000000-0000-4000-8000-000000000002', 'Import 2', 'Sonde', 'libre', 'k2');
      INSERT INTO public.program_version (program_id, number, label, class) VALUES
        ('00000000-0000-4000-8000-000000000001', 1, 'V1', 1),
        ('00000000-0000-4000-8000-000000000002', 1, 'V1', 1);
      INSERT INTO public.program_author (program_id, position, name) VALUES
        ('00000000-0000-4000-8000-000000000001', 0, 'Bob l’ancien'),
        ('00000000-0000-4000-8000-000000000002', 0, 'Bob l’ancien'),
        ('00000000-0000-4000-8000-000000000002', 1, 'Zoé');
    `);
    expect(await as(admin).unlinkedAuthors()).toEqual([
      { name: 'Bob l’ancien', programs: ['Import 1', 'Import 2'] },
      { name: 'Zoé', programs: ['Import 2'] },
    ]);
    expect(await as(admin).linkAuthor('Bob l’ancien', '10002')).toBe(2);
    expect(
      await as(friend).get('00000000-0000-4000-8000-000000000002'),
    ).toMatchObject({
      relation: 'author',
      canEdit: true,
      imported: true,
      authors: [
        { name: 'Bob', dreadcastId: '10002' },
        { name: 'Zoé', dreadcastId: null },
      ],
    });
  });
});

/** What the database refuses on its own, whatever the API lets through. */
describe('row level security', () => {
  it('stops who has no right on a program', async () => {
    const { id } = await as(author).create(payload());
    const shared = await as(author).create(payload({ visibility: 'libre' }));

    for (const target of [id, shared.id]) {
      await withUser(testDb.db, stranger, async (tx) => {
        const row = eq(program.id, target);
        expect(
          await tx.update(program).set({ name: 'x' }).where(row).returning(),
        ).toEqual([]);
        expect(await tx.delete(program).where(row).returning()).toEqual([]);
        expect(
          await tx
            .update(program_version)
            .set({ class: 9 })
            .where(eq(program_version.program_id, target))
            .returning(),
        ).toEqual([]);
      });
      await expect(
        withUser(testDb.db, stranger, (tx) =>
          tx.insert(program_author).values({
            program_id: target,
            position: 1,
            name: 'x',
            player_id: '10003',
          }),
        ),
      ).rejects.toThrow();
      await expect(
        withUser(testDb.db, stranger, (tx) =>
          tx
            .insert(program_grant)
            .values({ program_id: target, player_id: '10003' }),
        ),
      ).rejects.toThrow();
    }
  });
});
