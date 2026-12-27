import { PGlite } from '@electric-sql/pglite';
import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vite-plus/test';

import { TEST_ACCOUNTS } from './dev-data/test-accounts.js';
import { migrate } from './migrate.js';
import { setupPreviewDatabase } from './preview.js';
import { wipeSchemas } from './reset.js';
import { MIGRATIONS_DIR, pgliteConnection } from './testing/test-db.js';

let client: PGlite;

// Starting PGlite can take over 10 s while the whole suite runs in parallel.
beforeEach(async () => {
  client = await PGlite.create();
}, 60_000);

afterEach(() => client.close());

const players = async () => {
  const { rows } = await client.query<{ dreadcast_id: string }>(
    'SELECT dreadcast_id FROM public.player ORDER BY dreadcast_id',
  );
  return rows.map((row) => row.dreadcast_id);
};

describe('migrations', () => {
  it('let a non-superuser owner that creates the roles switch to them (Neon)', async () => {
    // Neon: the database belongs to a CREATEROLE role that is not superuser,
    // and the migrations create anon / authenticated themselves.
    await client.exec(`
      CREATE ROLE app_owner LOGIN CREATEROLE NOSUPERUSER;
      ALTER DATABASE postgres OWNER TO app_owner;
      SET ROLE app_owner;
    `);

    await migrate(pgliteConnection(client), MIGRATIONS_DIR);

    const { rows } = await client.query(
      `SELECT pg_has_role('anon', 'SET') AS anon,
              pg_has_role('authenticated', 'SET') AS auth`,
    );
    expect(rows[0]).toEqual({ anon: true, auth: true });
    await client.exec(`
      BEGIN;
      SET LOCAL ROLE authenticated;
      SELECT count(*) FROM public.player;
      ROLLBACK;
    `);
  }, 60_000);

  it('apply once', async () => {
    const connection = pgliteConnection(client);

    expect((await migrate(connection, MIGRATIONS_DIR)).length).toBeGreaterThan(
      0,
    );
    expect(await migrate(connection, MIGRATIONS_DIR)).toEqual([]);
  }, 60_000);

  it('refuse a database filled by other means', async () => {
    await client.exec('CREATE TABLE public.other (id int)');

    await expect(
      migrate(pgliteConnection(client), MIGRATIONS_DIR),
    ).rejects.toThrow(/Refusing to migrate/);
  }, 60_000);
});

/** The migrations up to this one, alone in a folder. */
const migrationsBefore = async (tag: string) => {
  const dir = await mkdtemp(join(tmpdir(), 'deepdive-migrations-'));
  await cp(MIGRATIONS_DIR, dir, { recursive: true });
  const path = join(dir, 'meta', '_journal.json');
  const journal = JSON.parse(await readFile(path, 'utf8')) as {
    entries: ReadonlyArray<{ tag: string }>;
  };
  const end = journal.entries.findIndex((entry) => entry.tag === tag);
  await writeFile(
    path,
    JSON.stringify({ ...journal, entries: journal.entries.slice(0, end) }),
  );
  return dir;
};

describe('0008_profiles', () => {
  it('turns the bonus and the first post of a sheet into a profile', async () => {
    const connection = pgliteConnection(client);
    const dir = await migrationsBefore('0008_profiles');
    await migrate(connection, dir);
    await rm(dir, { recursive: true });
    await client.exec(`
      INSERT INTO public.player (dreadcast_id, name) VALUES
        ('10001', 'Alice'), ('10002', 'Bob'), ('10003', 'Carl');
      INSERT INTO public.diver
        (player_id, persona, specialties, equipment_uba) VALUES
        ('10001', 'Aria', '{chef,offensif,soutien}', 0),
        ('10002', 'Bix', '{chef}', 40),
        ('10003', 'Kern', '{}', 0);
    `);

    await migrate(connection, MIGRATIONS_DIR);

    const { rows } = await client.query(
      'SELECT player_id, role, equipment_uba, favorite FROM public.diver_profile ORDER BY 1',
      [],
      { rowMode: 'array' },
    );
    expect(rows).toEqual([
      ['10001', 'offensif', 0, true],
      ['10002', null, 40, true],
    ]);
  }, 60_000);
});

describe('0007_teams_and_invitations', () => {
  it('asks the members of the saved teams, but not their owner', async () => {
    const connection = pgliteConnection(client);
    const dir = await migrationsBefore('0007_teams_and_invitations');
    await migrate(connection, dir);
    await rm(dir, { recursive: true });
    const id = '00000000-0000-4000-8000-000000000001';
    await client.exec(`
      INSERT INTO public.player (dreadcast_id, name) VALUES
        ('10001', 'Alice'), ('10002', 'Bob');
      INSERT INTO public.crew_preset (id, owner_id, name) VALUES ('${id}', '10001', 'Avant');
      INSERT INTO public.crew_preset_member (crew_id, player_id, position) VALUES
        ('${id}', '10001', 0), ('${id}', '10002', 1);
    `);

    await migrate(connection, MIGRATIONS_DIR);

    const { rows } = await client.query(
      'SELECT player_id, status FROM public.crew_preset_member ORDER BY 1',
      [],
      { rowMode: 'array' },
    );
    expect(rows).toEqual([
      ['10001', 'accepted'],
      ['10002', 'pending'],
    ]);
  });
});

describe('0006_identities_and_places', () => {
  it('keeps one place, one leader, and takes personas out of the journal', async () => {
    const connection = pgliteConnection(client);
    const dir = await migrationsBefore('0006_identities_and_places');
    await migrate(connection, dir);
    await rm(dir, { recursive: true });
    const id = '00000000-0000-4000-8000-000000000001';
    await client.exec(`
      INSERT INTO public.player (dreadcast_id, name) VALUES
        ('10001', 'Alice'), ('10002', 'Bob'), ('10003', 'Carl'), ('10004', 'Dana');
      INSERT INTO public.dive (id, name, created_by) VALUES ('${id}', 'Avant', '10001');
      INSERT INTO public.dive_member (dive_id, player_id, roles) VALUES
        ('${id}', '10001', '{soutien,defensif}'),
        ('${id}', '10002', '{chef,operateur}'),
        ('${id}', '10003', '{offensif,chef}'),
        ('${id}', '10004', '{chef}');
      INSERT INTO public.crew_preset (id, owner_id, name) VALUES ('${id}', '10001', 'Avant');
      INSERT INTO public.crew_preset_member (crew_id, player_id, position, roles) VALUES
        ('${id}', '10003', 1, '{chef,mobilite}'),
        ('${id}', '10001', 0, '{chef}');
      INSERT INTO public.dive_event
        (dive_id, kind, actor_id, actor_name, member_id, member_name) VALUES
        ('${id}', 'soin', '10001', 'Aria', '10003', 'Kern'),
        ('${id}', 'debut', NULL, 'Partie', NULL, NULL);
    `);

    await migrate(connection, MIGRATIONS_DIR);

    const read = async (query: string) =>
      (await client.query(query, [], { rowMode: 'array' })).rows;
    expect(
      await read('SELECT player_id, roles FROM public.dive_member ORDER BY 1'),
    ).toEqual([
      ['10001', ['soutien']],
      ['10002', ['operateur']],
      ['10003', ['chef', 'offensif']],
      ['10004', []],
    ]);
    expect(
      await read(
        'SELECT player_id, roles FROM public.crew_preset_member ORDER BY 1',
      ),
    ).toEqual([
      ['10001', ['chef']],
      ['10003', ['mobilite']],
    ]);
    expect(
      await read(
        'SELECT actor_name, member_name FROM public.dive_event ORDER BY id',
      ),
    ).toEqual([
      ['Alice', 'Carl'],
      ['Partie', null],
    ]);
  }, 60_000);
});

describe('setupPreviewDatabase', () => {
  it('rebuilds the database at each build', async () => {
    const rebuild = () =>
      setupPreviewDatabase(pgliteConnection(client), {
        migrationsDir: MIGRATIONS_DIR,
        reset: wipeSchemas,
      });
    const expected = [
      ...TEST_ACCOUNTS.map((account) => account.dreadcastId),
      '76113',
    ];

    await rebuild();
    expect(await players()).toEqual(expected);

    await client.exec(
      "INSERT INTO public.player (dreadcast_id, name) VALUES ('10001', 'Alice')",
    );
    const report = await rebuild();
    expect(report.reset).toBe(true);
    expect(report.applied.length).toBeGreaterThan(0);
    expect(await players()).toEqual(expected);
  }, 60_000);
});
