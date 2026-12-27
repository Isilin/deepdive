import { z } from '@hono/zod-openapi';

import { HttpsUrl } from '../../platform/fields.js';
import { DIVE_ROLES, PERSONA_MAX, UBA_MAX } from './diver.rules.js';

export const DiveRoleSchema = z.enum(DIVE_ROLES);

export const Diver = z
  .object({
    dreadcastId: z.string(),
    /** Name of the character (dc-auth). */
    name: z.string(),
    /** Name in the Matrix: null when it is not the caller's to know. */
    persona: z.string().nullable(),
    /** Portrait of the persona, as secret as its name. */
    avatarUrl: z.string().nullable(),
    specialties: z.array(DiveRoleSchema),
    naturalUba: z.number(),
    equipmentUba: z.number(),
    updatedAt: z.string(),
  })
  .openapi('Diver');
export type Diver = z.infer<typeof Diver>;

export const DiversResponse = z.object({ divers: z.array(Diver) });
export const DiverResponse = z.object({ diver: Diver });

const Uba = z.number().int().min(0).max(UBA_MAX);

/** The player's own sheet (PUT /divers/me). */
export const DiverPayload = z.object({
  persona: z.string().trim().min(1).max(PERSONA_MAX),
  avatarUrl: HttpsUrl.nullable(),
  specialties: z
    .array(DiveRoleSchema)
    .max(DIVE_ROLES.length)
    .refine((roles) => new Set(roles).size === roles.length),
  naturalUba: Uba,
  equipmentUba: Uba,
});
export type DiverPayload = z.infer<typeof DiverPayload>;

/** Every player, to name a co-author or give a program. */
export const PlayersResponse = z.object({
  players: z.array(
    z.object({ dreadcastId: z.string(), name: z.string() }).openapi('Player'),
  ),
});
export type PlayersResponse = z.infer<typeof PlayersResponse>;
