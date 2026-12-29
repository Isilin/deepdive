import { afterAll, beforeAll, describe, expect, it } from 'vite-plus/test';

import {
  createPlayer,
  makeTestDb,
  type TestDb,
} from '../../db/testing/test-db.js';
import {
  makeTestApi,
  TEST_ADMIN,
  TEST_USER,
  ADMIN_TOKEN,
  VALID_TOKEN,
} from '../../testing/test-api.js';
import type { Crew } from '../crew/crew.schema.js';
import type { DiveDetail } from './dive.schema.js';

let testDb: TestDb;
let request: ReturnType<typeof makeTestApi>;

beforeAll(async () => {
  testDb = await makeTestDb();
  await createPlayer(testDb, TEST_USER.dreadcastId, { name: TEST_USER.name });
  await createPlayer(testDb, TEST_ADMIN.dreadcastId, { name: TEST_ADMIN.name });
  request = makeTestApi({ db: testDb.db });
}, 60_000);

afterAll(() => testDb.close());

const call = (
  path: string,
  method = 'GET',
  body?: unknown,
  token = VALID_TOKEN,
) => request(`/api${path}`, { method, token, body });

const body = {
  name: 'Sous-réseau',
  scheduledAt: '2027-01-02T20:00:00+01:00',
  objective: '',
  briefing: '',
  crewId: null,
};

describe('dives', () => {
  it('need a session', async () => {
    for (const path of ['/dives', '/crews']) {
      expect((await request(`/api${path}`)).status).toBe(401);
    }
  });

  it('refuse a malformed request', async () => {
    for (const change of [
      { name: ' ' },
      { scheduledAt: 'demain' },
      { objective: 'x'.repeat(201) },
      { crewId: 'x' },
      { sourceId: 'x' },
      {
        crewId: '00000000-0000-4000-8000-000000000000',
        sourceId: '00000000-0000-4000-8000-000000000000',
      },
    ]) {
      const response = await call('/dives', 'POST', { ...body, ...change });
      expect(response.status, JSON.stringify(change)).toBe(400);
    }
    expect((await call('/dives/x')).status).toBe(400);
    expect(
      (await call('/dives/00000000-0000-4000-8000-000000000000')).status,
    ).toBe(404);
  });

  it('go from their creation to their deletion', async () => {
    const crewResponse = await call('/crews', 'POST', {
      name: 'Duo',
      members: [{ dreadcastId: TEST_ADMIN.dreadcastId, roles: ['chef'] }],
    });
    expect(crewResponse.status).toBe(201);
    const { crew } = (await crewResponse.json()) as { crew: Crew };

    const created = await call('/dives', 'POST', body);
    expect(created.status).toBe(201);
    const { dive } = (await created.json()) as { dive: DiveDetail };
    const path = `/dives/${dive.id}`;
    const me = `${path}/members/${TEST_USER.dreadcastId}`;
    const other = `${path}/members/${TEST_ADMIN.dreadcastId}`;

    expect(
      (
        await call(path, 'PUT', {
          name: 'Autre',
          scheduledAt: null,
          objective: 'Entrer',
          briefing: '',
          updatedAt: dive.updatedAt,
        })
      ).status,
    ).toBe(200);
    expect(
      (
        await call(`${path}/members`, 'POST', {
          dreadcastId: TEST_ADMIN.dreadcastId,
        })
      ).status,
    ).toBe(200);
    expect(
      (await call(`${path}/crew`, 'POST', { crewId: crew.id })).status,
    ).toBe(200);
    expect(
      (
        await call(`${me}/roles`, 'PUT', {
          roles: ['chef', 'soutien', 'mobilite'],
        })
      ).status,
    ).toBe(400);
    expect(
      (await call(`${me}/roles`, 'PUT', { roles: ['soutien'] })).status,
    ).toBe(200);

    const programResponse = await call('/programs', 'POST', {
      name: 'Raven',
      type: 'Killer',
      imageUrl: null,
      sourceUrl: null,
      visibility: 'perso',
      version: {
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
      },
    });
    const { program } = (await programResponse.json()) as {
      program: { id: string };
    };
    expect(await (await call(`${me}/programs`)).json()).toEqual({
      programIds: [program.id],
    });
    expect((await call(`${other}/programs`)).status).toBe(403);
    const loaded = await call(`${me}/programs/${program.id}`, 'PUT', {
      location: 'embarque',
    });
    expect(await loaded.json()).toMatchObject({
      dive: {
        name: 'Autre',
        scheduledAt: null,
        members: [
          { roles: ['soutien'], programs: [{ name: 'Raven', class: 2 }] },
        ],
        guests: [{ name: TEST_ADMIN.name, roles: ['chef'], status: 'pending' }],
      },
    });
    expect((await call(`${me}/programs/${program.id}`, 'DELETE')).status).toBe(
      200,
    );

    const late = await call(`${path}/late-join`, 'PUT', { lateJoin: true });
    expect(await late.json()).toMatchObject({ dive: { lateJoin: true } });
    const asked = await call('/invitations', 'GET', undefined, ADMIN_TOKEN);
    expect(await asked.json()).toMatchObject({
      dives: [{ id: dive.id, name: 'Autre', invitedBy: TEST_USER.name }],
      crews: [{ id: crew.id }],
    });
    const answer = async (to: string) =>
      (await call(`/invitations/${to}`, 'PUT', { accepts: true }, ADMIN_TOKEN))
        .status;
    expect(await answer(`dives/${dive.id}`)).toBe(204);
    expect(await answer(`dives/${dive.id}`)).toBe(409);
    expect(await answer(`crews/${crew.id}`)).toBe(204);
    expect(
      (
        await call(
          `/crews/${crew.id}/members/me`,
          'DELETE',
          undefined,
          ADMIN_TOKEN,
        )
      ).status,
    ).toBe(204);

    // They lead: someone does after them.
    expect((await call(other, 'DELETE')).status).toBe(422);
    expect(
      (await call(`${other}?successor=${TEST_USER.dreadcastId}`, 'DELETE'))
        .status,
    ).toBe(204);
    expect(await (await call('/dives')).json()).toMatchObject({
      dives: [{ id: dive.id, members: [{ name: TEST_USER.name }] }],
    });
    expect((await call(path, 'DELETE')).status).toBe(204);
    expect((await call(path)).status).toBe(404);
    expect(
      (
        await call(`/crews/${crew.id}`, 'PUT', {
          name: 'Trio',
          members: [{ dreadcastId: TEST_USER.dreadcastId, roles: [] }],
        })
      ).status,
    ).toBe(200);
    expect((await call(`/crews/${crew.id}`, 'DELETE')).status).toBe(204);
    expect(await (await call('/crews')).json()).toEqual({ crews: [] });
  });
});
