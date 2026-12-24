import type { Crew, CrewPayload } from './crew.schema.js';

/** Teams kept by the signed-in player. Someone else's is a 404. */
export interface CrewRepo {
  readonly list: () => Promise<Crew[]>;
  readonly create: (payload: CrewPayload) => Promise<Crew>;
  readonly update: (id: string, payload: CrewPayload) => Promise<Crew>;
  readonly remove: (id: string) => Promise<void>;
}
