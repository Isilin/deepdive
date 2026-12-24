import type { ProgramVisibility } from './program.rules.js';
import type {
  AuthorEntry,
  CreateProgramPayload,
  ProgramDetail,
  ProgramSummary,
  UnlinkedAuthor,
  UpdateProgramPayload,
  VersionPayload,
} from './program.schema.js';

/**
 * Programs as the signed-in player may see and change them. A program they
 * cannot see is a 404, one they cannot change a 403.
 */
export interface ProgramRepo {
  readonly list: () => Promise<ProgramSummary[]>;
  readonly get: (id: string) => Promise<ProgramDetail>;
  /** The caller becomes its first author. */
  readonly create: (payload: CreateProgramPayload) => Promise<ProgramDetail>;
  /** Corrects the program and its current version. */
  readonly update: (
    id: string,
    payload: UpdateProgramPayload,
  ) => Promise<ProgramDetail>;
  readonly publish: (
    id: string,
    version: VersionPayload,
  ) => Promise<ProgramDetail>;
  readonly setVisibility: (
    id: string,
    visibility: ProgramVisibility,
  ) => Promise<void>;
  readonly setAuthors: (
    id: string,
    authors: ReadonlyArray<AuthorEntry>,
  ) => Promise<void>;
  readonly give: (id: string, dreadcastId: string) => Promise<void>;
  readonly takeBack: (id: string, dreadcastId: string) => Promise<void>;
  readonly remove: (id: string) => Promise<void>;
  /** Shared catalogue: authors known by name only. */
  readonly unlinkedAuthors: () => Promise<UnlinkedAuthor[]>;
  /** Returns how many programs now belong to the player. */
  readonly linkAuthor: (name: string, dreadcastId: string) => Promise<number>;
}
