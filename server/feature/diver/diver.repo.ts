import type { Diver, DiverPayload, PlayersResponse } from './diver.schema.js';

/** Sheets of the divers, as the signed-in player sees them. */
export interface DiverRepo {
  readonly list: () => Promise<Diver[]>;
  /** NO_ROWS when the player has no sheet. */
  readonly get: (dreadcastId: string) => Promise<Diver>;
  /** Creates or replaces the caller's own sheet. */
  readonly saveOwn: (payload: DiverPayload) => Promise<Diver>;
  readonly players: () => Promise<PlayersResponse['players']>;
}
