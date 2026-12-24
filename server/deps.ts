import type { DiverRepo } from './feature/diver/diver.repo.js';
import type { ProgramRepo } from './feature/program/program.repo.js';
import type { Auth, User } from './platform/auth.js';
import type { TestAccountsDeps } from './platform/test-accounts.js';

/**
 * Services behind the routes: real ones in production (live.ts), fakes in
 * tests. User-scoped repositories are built per request from the caller.
 */
export interface Deps {
  /** Sign-in through dc-auth: its routes and the session guards. */
  readonly auth: Auth;
  readonly diversOf: (user: User) => DiverRepo;
  readonly programsOf: (user: User) => ProgramRepo;
  /** Throws when the database is unreachable. */
  readonly checkDatabase: () => Promise<void>;
  /** Sign-in as the test accounts: previews and the local API only. */
  readonly testAccounts?: TestAccountsDeps;
}
