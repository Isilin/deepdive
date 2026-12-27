import type { Crew, CrewPayload } from './crew.schema.js';

/**
 * Teams of the signed-in player: those they lead and those they are in; an
 * admin reads them all. Only its owner changes one, for anyone else it is a
 * 404.
 */
export interface CrewRepo {
  /** Without those that wait for an answer: see InvitationRepo. */
  readonly list: () => Promise<Crew[]>;
  readonly create: (payload: CrewPayload) => Promise<Crew>;
  /** Those who stay keep their answer; the newcomers are invited. */
  readonly update: (id: string, payload: CrewPayload) => Promise<Crew>;
  readonly remove: (id: string) => Promise<void>;
  /** Asks someone who declined once more. */
  readonly inviteAgain: (id: string, dreadcastId: string) => Promise<Crew>;
  /** The caller goes; the dives they are in keep them. */
  readonly leave: (id: string) => Promise<void>;
}
