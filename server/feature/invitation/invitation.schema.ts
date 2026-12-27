import { z } from '@hono/zod-openapi';

import { Crew } from '../crew/crew.schema.js';
import { DiveRoleSchema } from '../diver/diver.schema.js';

/** What a player is told of a dive before they accept: not the briefing. */
export const DiveInvitation = z
  .object({
    id: z.string(),
    name: z.string(),
    scheduledAt: z.string().nullable(),
    /** The dive is already under way: accepting joins it at once. */
    startedAt: z.string().nullable(),
    objective: z.string(),
    /** null: their account is gone. */
    invitedBy: z.string().nullable(),
    /** To watch it only. */
    isObserver: z.boolean(),
    /** Places waiting for the player. */
    roles: z.array(DiveRoleSchema),
    /** Those who are in, not those who are asked. */
    members: z.array(
      z.object({
        dreadcastId: z.string(),
        name: z.string(),
        roles: z.array(DiveRoleSchema),
      }),
    ),
  })
  .openapi('DiveInvitation');
export type DiveInvitation = z.infer<typeof DiveInvitation>;

export const Invitations = z.object({
  dives: z.array(DiveInvitation),
  crews: z.array(Crew),
});
export type Invitations = z.infer<typeof Invitations>;

export const AnswerPayload = z.object({ accepts: z.boolean() });

/** Players who add the caller to their dives without asking. */
export const TrustedResponse = z.object({
  trusted: z.array(z.object({ dreadcastId: z.string(), name: z.string() })),
});
export type Trusted = z.infer<typeof TrustedResponse>['trusted'];
