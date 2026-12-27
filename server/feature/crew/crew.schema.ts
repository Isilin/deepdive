import { z } from '@hono/zod-openapi';

import { DreadcastId } from '../../platform/fields.js';
import { DIVE_NAME_MAX, isLeader } from '../dive/dive.rules.js';
import { MemberRoles } from '../dive/dive.schema.js';
import { DiveRoleSchema } from '../diver/diver.schema.js';

/** Far above any team: only bounds the size of a request. */
const CREW_SIZE_MAX = 100;

/** declined: told to the owner alone. */
export const CREW_ANSWERS = ['pending', 'accepted', 'declined'] as const;
const CrewAnswer = z.enum(CREW_ANSWERS);

/** A team led by its owner, whose members said yes once for all its dives. */
export const Crew = z
  .object({
    id: z.string(),
    name: z.string(),
    owner: z.object({ dreadcastId: z.string(), name: z.string() }),
    /** The answer of the caller; null: they are not in the team. */
    own: CrewAnswer.nullable(),
    members: z.array(
      z.object({
        dreadcastId: z.string(),
        name: z.string(),
        roles: z.array(DiveRoleSchema),
        status: CrewAnswer,
      }),
    ),
  })
  .openapi('Crew');
export type Crew = z.infer<typeof Crew>;

export const CrewsResponse = z.object({ crews: z.array(Crew) });
export const CrewResponse = z.object({ crew: Crew });

export const CrewPayload = z.object({
  name: z.string().trim().min(1).max(DIVE_NAME_MAX),
  members: z
    .array(z.object({ dreadcastId: DreadcastId, roles: MemberRoles }))
    .min(1)
    .max(CREW_SIZE_MAX)
    .refine(
      (members) =>
        new Set(members.map(({ dreadcastId }) => dreadcastId)).size ===
          members.length &&
        members.filter(({ roles }) => isLeader(roles)).length <= 1,
    ),
});
export type CrewPayload = z.infer<typeof CrewPayload>;
