import { PGlite } from '@electric-sql/pglite';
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
