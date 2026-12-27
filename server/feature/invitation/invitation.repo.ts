import type { Invitations, Trusted } from './invitation.schema.js';

/** What others ask of the signed-in player, and whom they need not ask. */
export interface InvitationRepo {
  /** Those that still hold and wait for an answer. */
  readonly list: () => Promise<Invitations>;
  /** 409 when the invitation no longer holds. */
  readonly answerDive: (id: string, accepts: boolean) => Promise<void>;
  readonly answerCrew: (id: string, accepts: boolean) => Promise<void>;
  /** Known to the caller alone. */
  readonly trusted: () => Promise<Trusted>;
  readonly trust: (dreadcastId: string) => Promise<Trusted>;
  readonly distrust: (dreadcastId: string) => Promise<Trusted>;
}
