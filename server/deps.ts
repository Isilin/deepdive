import type { CrewRepo } from './feature/crew/crew.repo.js';
import type { DiveRepo } from './feature/dive/dive.repo.js';
import type { DiverRepo } from './feature/diver/diver.repo.js';
import type { InvitationRepo } from './feature/invitation/invitation.repo.js';
import type { LiveRepo } from './feature/live/live.repo.js';
import type { ProgramRepo } from './feature/program/program.repo.js';
import type { RecordRepo } from './feature/record/record.repo.js';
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
  readonly divesOf: (user: User) => DiveRepo;
  readonly livesOf: (user: User) => LiveRepo;
  /** What is left of the closed dives, for their team or by a link. */
  readonly records: () => RecordRepo;
  readonly crewsOf: (user: User) => CrewRepo;
  readonly invitationsOf: (user: User) => InvitationRepo;
  /** Throws when the database is unreachable. */
  readonly checkDatabase: () => Promise<void>;
  /** Sign-in as the test accounts: previews and the local API only. */
  readonly testAccounts?: TestAccountsDeps;
}
