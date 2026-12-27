import { serve } from '@hono/node-server';
import { pgSessionStore } from '@isilin/dc-auth-client/pg';
import { Hono, type Context } from 'hono';
import { deleteCookie } from 'hono/cookie';
import { randomBytes, randomInt } from 'node:crypto';

import { createApp } from './app.js';
import { seedDevData } from './db/dev-data/index.js';
import { TEST_ADMIN_ID } from './db/dev-data/test-accounts.js';
import { checkDatabase } from './db/health.js';
import {
  createPlayer,
  makeTestDb,
  pgliteConnection,
} from './db/testing/test-db.js';
import type { Deps } from './deps.js';
import { makeCrewRepo } from './feature/crew/crew.repo.postgres.js';
import { makeDiveRepo } from './feature/dive/dive.repo.postgres.js';
import { makeDiverRepo } from './feature/diver/diver.repo.postgres.js';
import { makeInvitationRepo } from './feature/invitation/invitation.repo.postgres.js';
import { makeLiveRepo } from './feature/live/live.repo.postgres.js';
import { makePlayerRepo } from './feature/player/player.repo.postgres.js';
import { makeProgramRepo } from './feature/program/program.repo.postgres.js';
import { makeRecordRepo } from './feature/record/record.repo.postgres.js';
import { makeDcAuth } from './platform/dc-auth.js';
import {
  createTestSession,
  openTestSession,
} from './platform/test-accounts.js';

/**
 * API on an in-memory Postgres (PGlite), migrated and seeded at startup: no
 * database to install, everything is lost when it stops. For local checks
 * (`pnpm dev:api:local`) and the end-to-end tests, never for real data.
 *
 * dc-auth is never reached: signing in (`/api/auth/login`) opens a session
 * for the test admin (00001) at once, signing out closes it. The test
 * accounts (db/dev-data/) are seeded, and the account switcher signs in as
 * any of them, as on the previews. Routes of this server only, never in the
 * deployed API:
 * - `POST /__local/accounts` creates a fresh player with a session, for
 *   tests that must not share data.
 */
const PORT = Number(process.env.PORT ?? 3001);
const SESSION_COOKIE = 'dc_session';

const testDb = await makeTestDb();
const { db, admin } = testDb;
await seedDevData(pgliteConnection(admin));

const sessions = pgSessionStore(admin, { table: 'private.session' });
const players = makePlayerRepo(db);

const deps: Deps = {
  auth: makeDcAuth({
    config: {
      issuer: 'http://dc-auth.invalid/api/auth',
      clientId: 'local',
      clientSecret: 'local',
      secret: randomBytes(32).toString('hex'),
      origin: undefined,
    },
    sessions,
    players,
  }),
  testAccounts: { sessions, players },
  diversOf: (user) => makeDiverRepo(db, user),
  programsOf: (user) => makeProgramRepo(db, user),
  divesOf: (user) => makeDiveRepo(db, user),
  livesOf: (user) => makeLiveRepo(db, user),
  records: () => makeRecordRepo(db),
  crewsOf: (user) => makeCrewRepo(db, user),
  invitationsOf: (user) => makeInvitationRepo(db, user),
  checkDatabase: () => checkDatabase(db),
};

const cookieOptions = {
  path: '/api',
  httpOnly: true,
  secure: true,
  sameSite: 'Lax',
} as const;

/** A path of the app, never another origin. */
const localPath = (value: string | undefined) =>
  value?.startsWith('/') && !value.startsWith('//') ? value : '/';

const app = new Hono();

app.get('/api/auth/login', async (c: Context) => {
  await openTestSession(c, sessions, TEST_ADMIN_ID);
  return c.redirect(localPath(c.req.query('return')), 303);
});

app.post('/api/auth/logout', (c) => {
  deleteCookie(c, SESSION_COOKIE, cookieOptions);
  return c.json({ endSessionUrl: '/' }, 200);
});

// Five digits from 10000: never one of the test accounts (0000x).
const takenIds = new Set<string>();

app.post('/__local/accounts', async (c) => {
  let dreadcastId: string;
  do {
    dreadcastId = String(randomInt(10_000, 100_000));
  } while (takenIds.has(dreadcastId));
  takenIds.add(dreadcastId);

  const name = `Joueur ${dreadcastId}`;
  await createPlayer(testDb, dreadcastId, { name });
  // The token only: the caller decides which browser signs in.
  const token = await createTestSession(sessions, dreadcastId);
  return c.json({ dreadcastId, name, token }, 201);
});

app.route('/', createApp(deps));

serve({ fetch: app.fetch, port: PORT }, ({ port }) => {
  // oxlint-disable-next-line no-console -- local server log
  console.log(`Local API (PGlite) listening on port ${port}`);
});
