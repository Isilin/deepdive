import type { ProgramLocation } from '../dive/dive.rules.js';
import type { LiveDive } from './live.schema.js';

/**
 * The dive under way, shared by its team. Each action states what must be
 * true ("2 PV left", "this program on"), not a change: said twice, by the
 * diver and by the operator, it counts once. It answers with the dive as it
 * now stands, null when it is no longer under way.
 */
export interface LiveRepo {
  /** 'unchanged' when the caller already shows this revision. */
  readonly get: (
    id: string,
    since?: number,
  ) => Promise<LiveDive | 'unchanged' | null>;
  /** Freezes the team and starts the clock. Managers only. */
  readonly start: (id: string) => Promise<LiveDive | null>;
  /** Corrects when the dive started: the clock follows. Managers only. */
  readonly setStart: (
    id: string,
    startedAt: string,
  ) => Promise<LiveDive | null>;
  /** Back to the preparation, the journal is lost. Managers only. */
  readonly reset: (id: string) => Promise<void>;
  /** The diver, or the operator. */
  readonly setPv: (
    id: string,
    dreadcastId: string,
    pv: number,
  ) => Promise<LiveDive | null>;
  /** `cpu` null turns the program off. The diver, or the operator. */
  readonly activate: (
    id: string,
    dreadcastId: string,
    programId: string,
    cpu: number | null,
  ) => Promise<LiveDive | null>;
  /** The operator only. */
  readonly swap: (
    id: string,
    dreadcastId: string,
    entering: string,
    leaving: string | null,
  ) => Promise<LiveDive | null>;
  /**
   * Adds a program that was forgotten. The diver, beside the implant only:
   * during the dive, the operator alone changes what is in it.
   */
  readonly load: (
    id: string,
    dreadcastId: string,
    programId: string,
    location: ProgramLocation,
  ) => Promise<LiveDive | null>;
  /** Takes a program out of the dive. Same rule as `load`. */
  readonly unload: (
    id: string,
    dreadcastId: string,
    programId: string,
  ) => Promise<LiveDive | null>;
}
