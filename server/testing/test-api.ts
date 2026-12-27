import { memorySessionStore } from '@isilin/dc-auth-client';
import { createHash } from 'node:crypto';

import { createApp } from '../app.js';
import type { Db } from '../db/client.js';
import { TEST_ACCOUNTS } from '../db/dev-data/test-accounts.js';
import type { Deps } from '../deps.js';
import { makeCrewRepo } from '../feature/crew/crew.repo.postgres.js';
import { makeDiveRepo } from '../feature/dive/dive.repo.postgres.js';
import { makeDiverRepo } from '../feature/diver/diver.repo.postgres.js';
import { makeInvitationRepo } from '../feature/invitation/invitation.repo.postgres.js';
import { makeLiveRepo } from '../feature/live/live.repo.postgres.js';
import { makeProgramRepo } from '../feature/program/program.repo.postgres.js';
import { makeRecordRepo } from '../feature/record/record.repo.postgres.js';
import type { User } from '../platform/auth.js';
import { makeDcAuth } from '../platform/dc-auth.js';

export const TEST_USER: User = {
  dreadcastId: '12345',
  name: 'Testeur',
  role: 'user',
};
export const TEST_ADMIN: User = {
  dreadcastId: '54321',
  name: 'Admine',
  role: 'admin',
};
/** Session cookie of TEST_USER. */
export const VALID_TOKEN = 'valid-token';
/** Session cookie of TEST_ADMIN. */
export const ADMIN_TOKEN = 'admin-token';
const SESSION_COOKIE = 'dc_session';

const sha256 = (token: string) =>
  createHash('sha256').update(token).digest('hex');

/**
 * dc-auth's real client over an in-memory session store: VALID_TOKEN and
 * ADMIN_TOKEN are live sessions. dc-auth itself is never reached (only the
 * sign-in routes would).
 */
const makeTestAuth = async () => {
  const sessions = memorySessionStore();
  const players = new Map<string, User>(
    [TEST_USER, TEST_ADMIN, ...TEST_ACCOUNTS].map(
      ({ dreadcastId, name, role }) => [
        dreadcastId,
        { dreadcastId, name, role },
      ],
    ),
  );
  for (const [token, user] of [
    [VALID_TOKEN, TEST_USER],
    [ADMIN_TOKEN, TEST_ADMIN],
  ] as const) {
    await sessions.create(sha256(token), {
      userId: user.dreadcastId,
      subject: `sub-${user.dreadcastId}`,
      idToken: null,
      expiresAt: new Date(Date.now() + 3_600_000),
    });
  }
  const playerRepo = {
    signedIn: () => Promise.reject(new Error('signedIn is not faked')),
    find: async (dreadcastId: string) => players.get(dreadcastId) ?? null,
  };
  const auth = makeDcAuth({
    config: {
      issuer: 'https://dc-auth.test/api/auth',
      clientId: 'test-client',
      clientSecret: 'test-client-secret',
      secret: 'x'.repeat(32),
      origin: undefined,
    },
    sessions,
    players: playerRepo,
  });
  return { auth, sessions, players: playerRepo };
};

/** What a test replaces in the services. */
export interface Fakes {
  checkDatabase?: () => Promise<void>;
  /** Database behind the repositories (db/testing/test-db.ts). */
  db?: Db;
  /** Turns the account switcher's routes on, as on a preview. */
  testAccounts?: boolean;
}

const makeDeps = async (fakes: Fakes): Promise<Deps> => {
  const { auth, sessions, players } = await makeTestAuth();
  const database = () => {
    if (!fakes.db) {
      throw new Error('This test has no database');
    }
    return fakes.db;
  };

  return {
    auth,
    ...(fakes.testAccounts && { testAccounts: { sessions, players } }),
    diversOf: (user) => makeDiverRepo(database(), user),
    programsOf: (user) => makeProgramRepo(database(), user),
    divesOf: (user) => makeDiveRepo(database(), user),
    livesOf: (user) => makeLiveRepo(database(), user),
    records: () => makeRecordRepo(database()),
    crewsOf: (user) => makeCrewRepo(database(), user),
    invitationsOf: (user) => makeInvitationRepo(database(), user),
    checkDatabase: fakes.checkDatabase ?? (async () => undefined),
  };
};

/**
 * The whole API over fake services. Returns a `request(path, init)` helper
 * resolving to the Response.
 */
export const makeTestApi = (fakes: Fakes) => {
  const app = makeDeps(fakes).then(createApp);

  return (
    path: string,
    init: {
      method?: string;
      /** Session token, sent as the session cookie. */
      token?: string;
      body?: unknown;
      /** Sent as is (e.g. malformed JSON), instead of `body`. */
      rawBody?: string;
    } = {},
  ) => {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (init.token) {
      headers.Cookie = `${SESSION_COOKIE}=${init.token}`;
    }

    return app.then((ready) =>
      ready.request(`http://api.test${path}`, {
        method: init.method ?? 'GET',
        headers,
        body:
          init.rawBody ??
          (init.body === undefined ? undefined : JSON.stringify(init.body)),
      }),
    );
  };
};
