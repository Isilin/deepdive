import type { DiveRole } from '../diver/diver.rules.js';
import type { DiveOutcome, ProgramLocation } from './dive.rules.js';
import type {
  CreateDivePayload,
  DiveDetail,
  DiveSummary,
  ReportPayload,
  UpdateDivePayload,
} from './dive.schema.js';

/**
 * Dives of the signed-in player: those they created, are a member of or
 * watch; an admin reads them all. Any other is a 404, a change they may not make a 403. Each change answers with
 * the dive as it now stands.
 */
export interface DiveRepo {
  readonly list: () => Promise<DiveSummary[]>;
  readonly get: (id: string) => Promise<DiveDetail>;
  /**
   * With a saved team, or like a dive the caller runs: its members come back
   * to their places with their loadout, once they accept if they must be asked.
   */
  readonly create: (payload: CreateDivePayload) => Promise<DiveDetail>;
  readonly update: (
    id: string,
    payload: UpdateDivePayload,
  ) => Promise<DiveDetail>;
  readonly remove: (id: string) => Promise<void>;
  /**
   * Invites a player, once more if they declined; whoever trusts the caller
   * joins at once. Their place comes from their favorite profile. Also during the dive.
   */
  readonly addMember: (id: string, dreadcastId: string) => Promise<DiveDetail>;
  /**
   * Taking the lead relieves the former leader. Giving it up names a
   * successor, as long as someone can be one (successorsOf).
   */
  readonly setRoles: (
    id: string,
    dreadcastId: string,
    roles: ReadonlyArray<DiveRole>,
    successor?: string,
  ) => Promise<DiveDetail>;
  /**
   * The caller may leave; only a manager removes someone else. Also during
   * the dive: the journal keeps what they did.
   */
  readonly removeMember: (
    id: string,
    dreadcastId: string,
    successor?: string,
  ) => Promise<void>;
  /**
   * Asks a player to watch the dive, until it is closed; whoever trusts the
   * caller does at once.
   */
  readonly addObserver: (
    id: string,
    dreadcastId: string,
  ) => Promise<DiveDetail>;
  /** An observer may leave; only a manager removes someone else. */
  readonly removeObserver: (id: string, dreadcastId: string) => Promise<void>;
  /** Takes an invitation back. */
  readonly cancelInvitation: (
    id: string,
    dreadcastId: string,
  ) => Promise<DiveDetail>;
  /** Whether invitations sent before the launch still hold after it. */
  readonly setLateJoin: (id: string, lateJoin: boolean) => Promise<DiveDetail>;
  /**
   * Adds the crew's members and gives them its places; keeps the others.
   * Those who have not answered the crew yet are invited to the dive.
   */
  readonly applyCrew: (id: string, crewId: string) => Promise<DiveDetail>;
  readonly usablePrograms: (
    id: string,
    dreadcastId: string,
  ) => Promise<string[]>;
  /** Replaces what the diver takes along by one of their profiles. */
  readonly applyProfile: (
    id: string,
    dreadcastId: string,
    profileId: string,
  ) => Promise<DiveDetail>;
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
  /** Stops the clock and freezes the journal. Managers only, as below. */
  readonly end: (id: string, outcome?: DiveOutcome) => Promise<DiveDetail>;
  /** Undoes a closing made too soon, and forgets how it turned out. */
  readonly reopen: (id: string) => Promise<DiveDetail>;
  /** How a closed dive turned out; null: nobody says. */
  readonly setOutcome: (
    id: string,
    outcome: DiveOutcome | null,
  ) => Promise<DiveDetail>;
  readonly saveReport: (
    id: string,
    payload: ReportPayload,
  ) => Promise<DiveDetail>;
  /**
   * Opens the read-only link; the same one if there is one. It shows the dive
   * from its launch on.
   */
  readonly share: (id: string) => Promise<DiveDetail>;
  /** The link stops working for good. */
  readonly unshare: (id: string) => Promise<DiveDetail>;
}
