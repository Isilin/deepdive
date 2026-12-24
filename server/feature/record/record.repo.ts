import type { Caller } from '../../db/client.js';
import type { DiveRecord } from './record.schema.js';

/** Closed dives, read again. Anything else is a 404. */
export interface RecordRepo {
  /** For the team of the dive, and its creator. */
  readonly ofTeam: (caller: Caller, id: string) => Promise<DiveRecord>;
  /** For whoever holds the link, signed in or not. */
  readonly byLink: (token: string) => Promise<DiveRecord>;
}
