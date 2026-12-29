import { afterAll, beforeAll, expect, it } from 'vite-plus/test';

import {
  createPlayer,
  makeTestDb,
  type TestDb,
} from '../../db/testing/test-db.js';
import { makeTestApi, TEST_USER, VALID_TOKEN } from '../../testing/test-api.js';
import type { DiveDetail } from '../dive/dive.schema.js';
import type { DiveRecord, SharedDive } from './record.schema.js';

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
const diveOf = async (response: Response) => {
  expect(response.ok).toBe(true);
  return ((await response.json()) as { dive: DiveDetail }).dive;
};

it('goes from the closing to a link read without an account', async () => {
  const { id } = await diveOf(
    await call('/dives', 'POST', {
      name: 'Sous-réseau',
      scheduledAt: null,
      objective: '',
      briefing: 'Secret',
      crewId: null,
    }),
  );
  const path = `/dives/${id}`;
  expect((await call(`${path}/end`, 'POST')).status).toBe(409);
  await call(`${path}/live`, 'POST');
  expect((await call(`${path}/record`)).status).toBe(404);
  const { shareToken } = await diveOf(await call(`${path}/share`, 'POST'));
  const watched = await request(`/api/shared/${shareToken}`);
  const { live, revision } = (await watched.json()) as SharedDive;
  expect(live?.members).toMatchObject([{ name: TEST_USER.name, pv: 3 }]);
  expect(
    (await request(`/api/shared/${shareToken}?since=${revision}`)).status,
  ).toBe(204);
  // More than the database counts.
  expect(
    (await request(`/api/shared/${shareToken}?since=99999999999`)).status,
  ).toBe(400);

  expect((await call(`${path}/end?outcome=gagne`, 'POST')).status).toBe(400);
  expect(
    (await call(`${path}/outcome`, 'PUT', { outcome: 'echec' })).status,
  ).toBe(409);
  const { updatedAt, outcome } = await diveOf(
    await call(`${path}/end?outcome=echec`, 'POST'),
  );
  expect(outcome).toBe('echec');
  await diveOf(
    await call(`${path}/outcome`, 'PUT', { outcome: 'sans_objectif' }),
  );
  expect((await request(`/api${path}/record`)).status).toBe(401);
  expect(
    (
      await call(`${path}/report`, 'PUT', {
        report: 'x'.repeat(8001),
        updatedAt,
      })
    ).status,
  ).toBe(400);
  await diveOf(
    await call(`${path}/report`, 'PUT', {
      report: ' Rien à dire. ',
      updatedAt,
    }),
  );

  const shared = await request(`/api/shared/${shareToken}`);
  expect(shared.status).toBe(200);
  expect(shared.headers.get('Cache-Control')).toContain('no-store');
  const { record } = (await shared.json()) as { record: DiveRecord };
  expect(record).toMatchObject({
    name: 'Sous-réseau',
    outcome: 'sans_objectif',
    report: 'Rien à dire.',
    events: [{ kind: 'debut' }, { kind: 'fin' }],
  });

  await diveOf(await call(`${path}/share`, 'DELETE'));
  expect((await request(`/api/shared/${shareToken}`)).status).toBe(404);
  expect((await request('/api/shared/abc')).status).toBe(400);

  expect(await diveOf(await call(`${path}/end`, 'DELETE'))).toMatchObject({
    endedAt: null,
    outcome: null,
    report: 'Rien à dire.',
  });
});
