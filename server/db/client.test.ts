import { sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vite-plus/test';

import { isDbError } from '../platform/db-error.js';
import { withAnon, withUser } from './client.js';
import { checkDatabase } from './health.js';
import { player } from './schema.js';
import { createPlayer, makeTestDb, type TestDb } from './testing/test-db.js';

let testDb: TestDb;
let alice: string;

beforeAll(async () => {
  testDb = await makeTestDb();
  alice = await createPlayer(testDb, '10001');
}, 60_000);

afterAll(() => testDb.close());

const as = (dreadcastId: string, role: 'admin' | 'user' = 'user') => ({
  dreadcastId,
  role,
});

const whoAmI = sql`
  select current_user as role, private.user_id() as uid, private.is_admin() as admin
`;

describe('withAnon / withUser', () => {
  it('runs as the anon role without user', async () => {
    const { rows } = await withAnon(testDb.db, (tx) => tx.execute(whoAmI));
    expect(rows[0]).toEqual({ role: 'anon', uid: null, admin: false });
  });

  it('runs as the authenticated role with its caller', async () => {
    const { rows } = await withUser(testDb.db, as(alice), (tx) =>
      tx.execute(whoAmI),
    );
    expect(rows[0]).toEqual({
      role: 'authenticated',
      uid: alice,
      admin: false,
    });
  });

  it('tells admins apart', async () => {
    const { rows } = await withUser(testDb.db, as(alice, 'admin'), (tx) =>
      tx.execute(whoAmI),
    );
    expect(rows[0]).toMatchObject({ admin: true });
  });

  it('does not leak the caller into the next transaction', async () => {
    await withUser(testDb.db, as(alice, 'admin'), async () => undefined);
    const { rows } = await withAnon(testDb.db, (tx) => tx.execute(whoAmI));
    expect(rows[0]).toEqual({ role: 'anon', uid: null, admin: false });
  });

  it('answers the health check', async () => {
    await expect(checkDatabase(testDb.db)).resolves.toBeUndefined();
  });
});

describe('access rules', () => {
  const codeOf = (error: unknown) => isDbError(error) && error.code;

  it('shows the players to a signed-in player, not to a visitor', async () => {
    const rows = await withUser(testDb.db, as(alice), (tx) =>
      tx.select({ id: player.dreadcast_id }).from(player),
    );
    expect(rows).toEqual([{ id: alice }]);

    const refused = await withAnon(testDb.db, (tx) =>
      tx.select({ id: player.dreadcast_id }).from(player),
    ).catch((cause: unknown) => cause);
    expect(codeOf(refused)).toBe('42501');
  });

  it('lets nobody change a role or read the sessions', async () => {
    for (const query of [
      sql`update public.player set role = 'admin'`,
      sql`delete from public.player`,
      sql`select token_hash from private.session`,
    ]) {
      const refused = await withUser(testDb.db, as(alice, 'admin'), (tx) =>
        tx.execute(query),
      ).catch((cause: unknown) => cause);
      expect(codeOf(refused)).toBe('42501');
    }
  });
});
