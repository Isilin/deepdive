import { eq } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vite-plus/test';

import { withUser } from '../../db/client.js';
import { diver } from '../../db/schema.js';
import {
  createPlayer,
  makeTestDb,
  type TestDb,
} from '../../db/testing/test-db.js';
import {
  ADMIN_TOKEN,
  makeTestApi,
  TEST_ADMIN,
  TEST_USER,
  VALID_TOKEN,
} from '../../testing/test-api.js';

let testDb: TestDb;
let request: ReturnType<typeof makeTestApi>;

beforeAll(async () => {
  testDb = await makeTestDb();
  await createPlayer(testDb, TEST_USER.dreadcastId, { name: TEST_USER.name });
  await createPlayer(testDb, TEST_ADMIN.dreadcastId, {
    name: TEST_ADMIN.name,
    role: 'admin',
  });
  request = makeTestApi({ db: testDb.db });
}, 60_000);

afterAll(() => testDb.close());

const sheet = {
  persona: 'v4r',
  avatarUrl: 'https://exemple.fr/v4r.png',
  specialties: ['operateur', 'soutien'],
  naturalUba: 220,
  equipmentUba: 90,
};

const save = (body: unknown, token = VALID_TOKEN) =>
  request('/api/divers/me', { method: 'PUT', token, body });

describe('divers', () => {
  it('needs a session', async () => {
    for (const path of ['/api/divers', '/api/divers/12345', '/api/players']) {
      expect((await request(path)).status).toBe(401);
    }
    expect(
      (await request('/api/divers/me', { method: 'PUT', body: sheet })).status,
    ).toBe(401);
  });

  it('saves the player’s own sheet', async () => {
    const missing = await request(`/api/divers/${TEST_USER.dreadcastId}`, {
      token: VALID_TOKEN,
    });
    expect(missing.status).toBe(404);

    expect((await save(sheet)).status).toBe(200);
    const saved = await save({ ...sheet, naturalUba: 259, avatarUrl: null });
    const expected = {
      ...sheet,
      dreadcastId: TEST_USER.dreadcastId,
      name: TEST_USER.name,
      naturalUba: 259,
      avatarUrl: null,
    };
    expect(await saved.json()).toMatchObject({ diver: expected });

    const list = await request('/api/divers', { token: ADMIN_TOKEN });
    expect(await list.json()).toMatchObject({ divers: [expected] });
  });

  it('keeps the persona and its avatar from the other players', async () => {
    await withUser(testDb.db, TEST_ADMIN, (tx) =>
      tx.insert(diver).values({
        player_id: TEST_ADMIN.dreadcastId,
        persona: 'secrète',
        avatar_url: 'https://exemple.fr/secrete.png',
      }),
    );
    for (const path of ['/api/divers', '/api/divers/54321', '/api/players']) {
      const response = await request(path, { token: VALID_TOKEN });
      expect(response.status).toBe(200);
      const body = await response.text();
      expect(body).toContain('Admine');
      expect(body).not.toMatch(/secr[eè]te/);
    }
    const seen = await request('/api/divers/54321', { token: VALID_TOKEN });
    expect(await seen.json()).toMatchObject({
      diver: { name: 'Admine', persona: null, avatarUrl: null },
    });
  });

  it.each([
    ['a blank persona', { persona: '  ' }],
    ['a negative UBA', { naturalUba: -1 }],
    ['half a point of UBA', { equipmentUba: 1.5 }],
    ['an unknown specialty', { specialties: ['pirate'] }],
    ['the same specialty twice', { specialties: ['chef', 'chef'] }],
    ['an avatar over http', { avatarUrl: 'http://exemple.fr/a.png' }],
    ['a script as avatar', { avatarUrl: 'javascript:alert(1)' }],
  ])('refuses %s', async (_, change) => {
    expect((await save({ ...sheet, ...change })).status).toBe(400);
  });

  it('lists the players, with or without a sheet', async () => {
    const response = await request('/api/players', { token: VALID_TOKEN });
    expect(await response.json()).toEqual({
      players: [
        { dreadcastId: '54321', name: 'Admine' },
        { dreadcastId: '12345', name: 'Testeur' },
      ],
    });
  });

  it('is written by its owner alone, even in the database', async () => {
    await expect(
      withUser(testDb.db, TEST_ADMIN, (tx) =>
        tx.insert(diver).values({ player_id: '12345', persona: 'volée' }),
      ),
    ).rejects.toThrow();
    const changed = await withUser(testDb.db, TEST_ADMIN, (tx) =>
      tx
        .update(diver)
        .set({ persona: 'volée' })
        .where(eq(diver.player_id, TEST_USER.dreadcastId))
        .returning(),
    );
    expect(changed).toEqual([]);
  });
});
