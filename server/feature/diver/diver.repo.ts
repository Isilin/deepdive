import type { Diver, DiverPayload, PlayersResponse } from './diver.schema.js';
import type { DiverSheet, ProfilePayload } from './profile.schema.js';

/**
 * Sheets of the divers, as the signed-in player sees them. Written by the
 * diver, the operator of their dives until these are closed, and the admins.
 */
export interface DiverRepo {
  readonly list: () => Promise<Diver[]>;
  /** 404 when the player does not exist; the sheet may still be empty. */
  readonly get: (dreadcastId: string) => Promise<DiverSheet>;
  /** Creates or replaces a sheet, but its profiles. */
  readonly save: (
    dreadcastId: string,
    payload: DiverPayload,
  ) => Promise<DiverSheet>;
  /** Programs open to the diver, among those the caller can see. */
  readonly usablePrograms: (dreadcastId: string) => Promise<string[]>;
  /** null: a new one. The dives to come that follow it still do. */
  readonly saveProfile: (
    dreadcastId: string,
    profileId: string | null,
    payload: ProfilePayload,
  ) => Promise<DiverSheet>;
  readonly removeProfile: (
    dreadcastId: string,
    profileId: string,
  ) => Promise<DiverSheet>;
  readonly players: () => Promise<PlayersResponse['players']>;
}
