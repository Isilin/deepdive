import { eq, sql } from 'drizzle-orm';
import { afterAll, beforeAll, describe, expect, it } from 'vite-plus/test';

import { withUser } from '../../db/client.js';
import { diver, diver_profile } from '../../db/schema.js';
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
import type { DiverSheet } from './profile.schema.js';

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
  naturalUba: 220,
  identity: { persona: 'v4r', avatarUrl: 'https://exemple.fr/v4r.png' },
};
const profile = {
  name: 'Appui',
  role: 'soutien',
  equipmentUba: 90,
  isFavorite: false,
  programs: [],
};
const OWN = `/api/divers/${TEST_USER.dreadcastId}`;

const save = (body: unknown, token = VALID_TOKEN, path = OWN) =>
  request(path, { method: 'PUT', token, body });
const addProfile = (change = {}, token = VALID_TOKEN) =>
  request(`${OWN}/profiles`, {
    method: 'POST',
    token,
    body: { ...profile, ...change },
  });
const read = async (token = VALID_TOKEN) => {
  const response = await request(OWN, { token });
  return ((await response.json()) as { sheet: DiverSheet }).sheet;
};

describe('divers', () => {
  it('needs a session', async () => {
    for (const path of ['/api/divers', '/api/divers/12345', '/api/players']) {
      expect((await request(path)).status).toBe(401);
    }
    expect((await request(OWN, { method: 'PUT', body: sheet })).status).toBe(
      401,
    );
  });

  it('saves the player’s own sheet', async () => {
    expect(await read()).toEqual({
      dreadcastId: TEST_USER.dreadcastId,
      name: TEST_USER.name,
      diver: null,
      access: { edit: true, persona: true },
      profiles: [],
      changes: [],
    });
    expect(
      (await request('/api/divers/99999', { token: VALID_TOKEN })).status,
    ).toBe(404);
    // A profile goes in a sheet.
    expect((await addProfile()).status).toBe(422);

    expect((await save(sheet)).status).toBe(200);
    // Without the persona, that part stays.
    const saved = await save({ naturalUba: 259 });
    const expected = {
      dreadcastId: TEST_USER.dreadcastId,
      name: TEST_USER.name,
      naturalUba: 259,
      equipmentUba: 0,
      role: null,
      ...sheet.identity,
    };
    expect(await saved.json()).toMatchObject({ sheet: { diver: expected } });
    const list = await request('/api/divers', { token: ADMIN_TOKEN });
    expect(await list.json()).toEqual({ divers: [expected] });
  });

  it('keeps one favorite among the profiles', async () => {
    expect((await addProfile()).status).toBe(200);
    expect((await addProfile({ name: 'Assaut', role: null })).status).toBe(200);
    const favorites = async () =>
      (await read()).profiles.map(({ name, isFavorite }) => [name, isFavorite]);
    expect(await favorites()).toEqual([
      ['Appui', true],
      ['Assaut', false],
    ]);
    expect((await read()).diver).toMatchObject({
      role: 'soutien',
      equipmentUba: 90,
    });

    const [first, second] = (await read()).profiles;
    const path = `${OWN}/profiles/${second?.id}`;
    await save(
      { ...profile, name: 'Assaut', isFavorite: true },
      VALID_TOKEN,
      path,
    );
    expect(await favorites()).toEqual([
      ['Assaut', true],
      ['Appui', false],
    ]);
    await request(path, { method: 'DELETE', token: VALID_TOKEN });
    expect(await favorites()).toEqual([['Appui', true]]);
    expect(
      (await request(path, { method: 'DELETE', token: VALID_TOKEN })).status,
    ).toBe(404);
    // Taking the mark away changes nothing: there is always one.
    await save(profile, VALID_TOKEN, `${OWN}/profiles/${first?.id}`);
    expect(await favorites()).toEqual([['Appui', true]]);
  });

  it('signs each change, those of an admin for the admins alone', async () => {
    const seen = async (token?: string) =>
      (await read(token)).changes.map(({ editorName, kind }) => [
        editorName,
        kind,
      ]);
    const before = await seen();
    expect(before[0]).toEqual(['Testeur', 'profil']);
    expect((await save({ naturalUba: 230 }, ADMIN_TOKEN)).status).toBe(200);
    expect(await seen()).toEqual(before);
    expect((await seen(ADMIN_TOKEN))[0]).toEqual(['Admine', 'fiche']);
    expect((await read()).diver?.naturalUba).toBe(230);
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
      sheet: {
        diver: { name: 'Admine', persona: null, avatarUrl: null },
        access: { edit: false, persona: false },
        profiles: [],
        changes: [],
      },
    });
  });

  it.each([
    ['a blank persona', { identity: { persona: '  ', avatarUrl: null } }],
    ['a negative UBA', { naturalUba: -1 }],
    ['half a point of UBA', { naturalUba: 1.5 }],
    [
      'an avatar over http',
      { identity: { persona: null, avatarUrl: 'http://exemple.fr/a.png' } },
    ],
    [
      'a script as avatar',
      { identity: { persona: null, avatarUrl: 'javascript:alert(1)' } },
    ],
  ])('refuses %s', async (_, change) => {
    expect((await save({ ...sheet, ...change })).status).toBe(400);
  });

  it.each([
    ['an unknown post', { role: 'pirate' }],
    ['the lead as a post', { role: 'chef' }],
    ['no name', { name: ' ' }],
    [
      'the same program twice',
      {
        programs: ['embarque', 'stocke'].map((location) => ({
          id: '00000000-0000-4000-8000-0000000000a1',
          location,
        })),
      },
    ],
  ])('refuses a profile with %s', async (_, change) => {
    expect((await addProfile(change)).status).toBe(400);
  });

  it('refuses a program the diver cannot take', async () => {
    const programs = [
      { id: '00000000-0000-4000-8000-0000000000a1', location: 'embarque' },
    ];
    expect((await addProfile({ programs })).status).toBe(422);
  });

  it('refuses another player', async () => {
    const path = `/api/divers/${TEST_ADMIN.dreadcastId}`;
    expect((await save(sheet, VALID_TOKEN, path)).status).toBe(403);
    expect(
      (await request(`${path}/programs`, { token: VALID_TOKEN })).status,
    ).toBe(403);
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
    // Profiles go through the functions that check who asks, and sign.
    await expect(
      withUser(testDb.db, TEST_USER, (tx) =>
        tx.insert(diver_profile).values({ player_id: '12345', name: 'Libre' }),
      ),
    ).rejects.toThrow();
    for (const query of [
      sql`SELECT private.save_diver('54321', 1, false)`,
      sql`SELECT private.save_profile('54321', NULL, 'x', NULL, 0, true, '[]')`,
      sql`SELECT private.remove_profile('54321', gen_random_uuid())`,
      sql`SELECT private.equip_member(gen_random_uuid(), '54321')`,
    ]) {
      await expect(
        withUser(testDb.db, TEST_USER, (tx) => tx.execute(query)),
      ).rejects.toMatchObject({ code: '42501' });
    }
  });
});
