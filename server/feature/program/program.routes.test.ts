import { afterAll, beforeAll, describe, expect, it } from 'vite-plus/test';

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

const version = {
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
};
const body = {
  name: 'Raven',
  type: 'Killer',
  imageUrl: null,
  sourceUrl: null,
  visibility: 'libre',
  version,
};
const create = (payload: unknown) =>
  request('/api/programs', {
    method: 'POST',
    token: VALID_TOKEN,
    body: payload,
  });

describe('programs', () => {
  it('needs a session', async () => {
    expect((await request('/api/programs')).status).toBe(401);
    expect(
      (await request('/api/programs', { method: 'POST', body })).status,
    ).toBe(401);
  });

  it('goes from its creation to its deletion', async () => {
    const created = await create(body);
    expect(created.status).toBe(201);
    const { program } = (await created.json()) as { program: { id: string } };
    const path = `/api/programs/${program.id}`;
    const call = (suffix: string, method: string, payload?: unknown) =>
      request(`${path}${suffix}`, {
        method,
        token: VALID_TOKEN,
        body: payload,
      });

    const second = await call('/versions', 'POST', {
      version: { ...version, label: 'V2' },
    });
    expect(second.status).toBe(201);
    expect(
      (
        await call('', 'PUT', {
          name: 'Raven',
          type: 'Killer',
          imageUrl: null,
          sourceUrl: 'https://exemple.fr/raven',
          versionNumber: 2,
          version: { ...version, label: 'V2.1' },
        })
      ).status,
    ).toBe(200);
    expect(
      (await call('/visibility', 'PUT', { visibility: 'perso' })).status,
    ).toBe(204);
    expect(
      (await call(`/grants/${TEST_ADMIN.dreadcastId}`, 'PUT')).status,
    ).toBe(204);
    expect(
      (await call(`/grants/${TEST_ADMIN.dreadcastId}`, 'DELETE')).status,
    ).toBe(204);
    expect(
      (
        await call('/authors', 'PUT', {
          authors: [{ dreadcastId: TEST_USER.dreadcastId }, { name: 'Zoé' }],
        })
      ).status,
    ).toBe(204);
    expect(await (await call('', 'GET')).json()).toMatchObject({
      program: {
        versionLabel: 'V2.1',
        visibility: 'perso',
        authors: [{ name: TEST_USER.name }, { name: 'Zoé' }],
      },
    });
    expect((await call('', 'DELETE')).status).toBe(204);
    expect((await call('', 'GET')).status).toBe(404);
  });

  it.each([
    ['no name', { name: ' ' }],
    ['an unknown type', { type: 'Virus' }],
    ['a source over http', { sourceUrl: 'http://exemple.fr' }],
    ['a free class', { version: { ...version, class: 0 } }],
    ['half a range', { version: { ...version, classMin: 1 } }],
    [
      'a range upside down',
      { version: { ...version, classMin: 3, classMax: 1 } },
    ],
  ])('refuses %s', async (_, change) => {
    expect((await create({ ...body, ...change })).status).toBe(400);
  });

  it('keeps the author links to the admins, and says nothing of them', async () => {
    const link = (token: string) =>
      request('/api/admin/author-links', {
        method: 'POST',
        token,
        body: { name: 'Inconnue', dreadcastId: TEST_USER.dreadcastId },
      });
    const unknown = await request('/api/inconnue', { token: VALID_TOKEN });
    for (const response of [
      await link(VALID_TOKEN),
      await request('/api/admin/unlinked-authors', { token: VALID_TOKEN }),
    ]) {
      expect(response.status).toBe(unknown.status);
      expect(await response.text()).toBe(await unknown.clone().text());
    }
    expect((await link(ADMIN_TOKEN)).status).toBe(404);
    expect(
      (await request('/api/admin/unlinked-authors', { token: ADMIN_TOKEN }))
        .status,
    ).toBe(200);
  });
});
