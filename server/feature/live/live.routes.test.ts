import { afterAll, beforeAll, expect, it } from 'vite-plus/test';

import {
  createPlayer,
  makeTestDb,
  type TestDb,
} from '../../db/testing/test-db.js';
import { makeTestApi, TEST_USER, VALID_TOKEN } from '../../testing/test-api.js';
import type { LiveDive } from './live.schema.js';

let testDb: TestDb;
let request: ReturnType<typeof makeTestApi>;

beforeAll(async () => {
  testDb = await makeTestDb();
  await createPlayer(testDb, TEST_USER.dreadcastId, { name: TEST_USER.name });
  request = makeTestApi({ db: testDb.db });
}, 60_000);

afterAll(() => testDb.close());

const call = (path: string, method = 'GET', body?: unknown) =>
  request(`/api${path}`, { method, token: VALID_TOKEN, body });
const liveOf = async (response: Response) =>
  ((await response.json()) as { live: LiveDive | null }).live;

it('goes from the start to the reset', async () => {
  const created = await call('/dives', 'POST', {
    name: 'Sous-réseau',
    scheduledAt: null,
    objective: '',
    briefing: '',
    crewId: null,
  });
  const { dive } = (await created.json()) as { dive: { id: string } };
  const path = `/dives/${dive.id}/live`;
  const pv = `${path}/members/${TEST_USER.dreadcastId}/pv`;

  expect((await request(`/api${path}`)).status).toBe(401);
  expect(await liveOf(await call(path))).toBeNull();
  expect((await call(pv, 'PUT', { pv: 2 })).status).toBe(409);

  const start = await call(path, 'POST');
  expect(start.status).toBe(200);
  const { revision } = (await liveOf(start))!;

  const unchanged = await call(`${path}?since=${revision}`);
  expect(unchanged.status).toBe(204);
  expect(await unchanged.text()).toBe('');
  expect((await call(`${path}?since=x`)).status).toBe(400);

  expect((await call(pv, 'PUT', { pv: 4 })).status).toBe(400);
  expect((await call(pv, 'PUT', { pv: 1 })).status).toBe(200);
  expect(await liveOf(await call(`${path}?since=${revision}`))).toMatchObject({
    revision: revision + 1,
    members: [{ pv: 1 }],
    events: [{ kind: 'blessure', value: 1 }, { kind: 'debut' }],
  });

  const correction = `${path}/start`;
  expect((await call(correction, 'PUT', { startedAt: '21:15' })).status).toBe(
    400,
  );
  const startedAt = new Date(Date.now() - 60_000).toISOString();
  expect((await call(correction, 'PUT', { startedAt })).status).toBe(200);
  const program = `${path}/members/${TEST_USER.dreadcastId}/programs/${dive.id}`;
  expect((await call(program, 'PUT', { location: 'stocke' })).status).toBe(404);
  expect((await call(program, 'DELETE')).status).toBe(200);

  expect((await call(path, 'DELETE')).status).toBe(204);
  expect(await liveOf(await call(path))).toBeNull();
});
