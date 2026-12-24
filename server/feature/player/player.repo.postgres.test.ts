import { afterAll, beforeAll, describe, expect, it } from 'vite-plus/test';

import { makeTestDb, type TestDb } from '../../db/testing/test-db.js';
import { makePlayerRepo } from './player.repo.postgres.js';

let testDb: TestDb;

beforeAll(async () => {
  testDb = await makeTestDb();
}, 60_000);

afterAll(() => testDb.close());

describe('makePlayerRepo', () => {
  it('creates the player at the first sign-in, then follows the name', async () => {
    const players = makePlayerRepo(testDb.db);
    expect(await players.find('10001')).toBeNull();

    await players.signedIn({ dreadcastId: '10001', name: 'Alice' });
    expect(await players.find('10001')).toEqual({
      dreadcastId: '10001',
      name: 'Alice',
      role: 'user',
    });

    await testDb.admin.exec("UPDATE public.player SET role = 'admin'");
    expect(
      await players.signedIn({ dreadcastId: '10001', name: 'Alicia' }),
    ).toEqual({ dreadcastId: '10001', name: 'Alicia', role: 'admin' });
  });
});
