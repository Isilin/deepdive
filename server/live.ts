import { pgSessionStore } from '@isilin/dc-auth-client/pg';

import { checkDatabase } from './db/health.js';
import { makeNodeDb } from './db/pool.js';
import type { Deps } from './deps.js';
import { makeCrewRepo } from './feature/crew/crew.repo.postgres.js';
import { makeDiveRepo } from './feature/dive/dive.repo.postgres.js';
import { makeDiverRepo } from './feature/diver/diver.repo.postgres.js';
import { makeInvitationRepo } from './feature/invitation/invitation.repo.postgres.js';
import { makeLiveRepo } from './feature/live/live.repo.postgres.js';
import { makePlayerRepo } from './feature/player/player.repo.postgres.js';
import { makeProgramRepo } from './feature/program/program.repo.postgres.js';
import { makeRecordRepo } from './feature/record/record.repo.postgres.js';
import { readDatabaseConfig, readDcAuthConfig } from './platform/config.js';
import { makeDcAuth } from './platform/dc-auth.js';
import { testAccountsEnabled } from './platform/test-accounts.js';

/** Production services, configured from the environment. */
export const makeLiveDeps = (
  env: Readonly<Record<string, string | undefined>> = process.env,
): Deps => {
  const { url, poolMax } = readDatabaseConfig(env);
  const { db, pool } = makeNodeDb(url, poolMax);
  // Sessions are read by the server's own role (private.session).
  const sessions = pgSessionStore(pool, { table: 'private.session' });
  const players = makePlayerRepo(db);

  return {
    auth: makeDcAuth({ config: readDcAuthConfig(env), sessions, players }),
    ...(testAccountsEnabled(env) && { testAccounts: { sessions, players } }),
    diversOf: (user) => makeDiverRepo(db, user),
    programsOf: (user) => makeProgramRepo(db, user),
    divesOf: (user) => makeDiveRepo(db, user),
    livesOf: (user) => makeLiveRepo(db, user),
    records: () => makeRecordRepo(db),
    crewsOf: (user) => makeCrewRepo(db, user),
    invitationsOf: (user) => makeInvitationRepo(db, user),
    checkDatabase: () => checkDatabase(db),
  };
};
