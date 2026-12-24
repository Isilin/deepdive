import type { DiveRole } from '../diver/diver.rules.js';
import type { ProgramLocation } from './dive.rules.js';
import type {
  CreateDivePayload,
  DiveDetail,
  DiveSummary,
  UpdateDivePayload,
} from './dive.schema.js';

/**
 * Dives of the signed-in player: those they created or are a member of. Any
 * other is a 404, a change they may not make a 403. Each change answers with
 * the dive as it now stands.
 */
export interface DiveRepo {
  readonly list: () => Promise<DiveSummary[]>;
  readonly get: (id: string) => Promise<DiveDetail>;
  readonly create: (payload: CreateDivePayload) => Promise<DiveDetail>;
  readonly update: (
    id: string,
    payload: UpdateDivePayload,
  ) => Promise<DiveDetail>;
  readonly remove: (id: string) => Promise<void>;
  /** Places come from the player's specialties. */
  readonly addMember: (id: string, dreadcastId: string) => Promise<DiveDetail>;
  readonly setRoles: (
    id: string,
    dreadcastId: string,
    roles: ReadonlyArray<DiveRole>,
  ) => Promise<DiveDetail>;
  /** The caller may leave; only a manager removes someone else. */
  readonly removeMember: (id: string, dreadcastId: string) => Promise<void>;
  /** Adds the crew's members and gives them its places; keeps the others. */
  readonly applyCrew: (id: string, crewId: string) => Promise<DiveDetail>;
  readonly usablePrograms: (
    id: string,
    dreadcastId: string,
  ) => Promise<string[]>;
  /** Takes a program along, or moves it in or out of the implant. */
  readonly load: (
    id: string,
    dreadcastId: string,
    programId: string,
    location: ProgramLocation,
  ) => Promise<DiveDetail>;
  readonly unload: (
    id: string,
    dreadcastId: string,
    programId: string,
  ) => Promise<DiveDetail>;
}
