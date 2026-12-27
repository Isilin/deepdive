import type { Caller } from '../../db/client.js';
import type { DiveRecord, SharedDive } from './record.schema.js';

/** What is left of a dive, and what its link shows. Anything else is a 404. */
export interface RecordRepo {
  /** For the team of the dive, and its creator. */
  readonly ofTeam: (caller: Caller, id: string) => Promise<DiveRecord>;
  /**
   * For whoever holds the link, signed in or not. 'unchanged' while `since` is
   * still its revision.
   */
  readonly byLink: (
    token: string,
    since?: number,
  ) => Promise<SharedDive | 'unchanged'>;
}
