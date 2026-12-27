import { z } from '@hono/zod-openapi';

import { HttpsUrl } from '../../platform/fields.js';
import {
  DIVE_ROLES,
  PERSONA_MAX,
  PROFILE_ROLES,
  UBA_MAX,
} from './diver.rules.js';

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
    /** Post of their favorite profile; null: any, or no profile. */
    role: z.enum(PROFILE_ROLES).nullable(),
    naturalUba: z.number(),
    /** Of their favorite profile. */
    equipmentUba: z.number(),
  })
  .openapi('Diver');
export type Diver = z.infer<typeof Diver>;

export const DiversResponse = z.object({ divers: z.array(Diver) });

export const Uba = z.number().int().min(0).max(UBA_MAX);

/** A sheet (PUT /divers/{dreadcastId}). */
export const DiverPayload = z.object({
  naturalUba: Uba,
  /** Left as it is when absent: not everyone who edits a sheet knows it. */
  identity: z
    .object({
      persona: z.string().trim().min(1).max(PERSONA_MAX).nullable(),
      avatarUrl: HttpsUrl.nullable(),
    })
    .optional(),
});
export type DiverPayload = z.infer<typeof DiverPayload>;

/** Every player, to name a co-author or give a program. */
export const PlayersResponse = z.object({
  players: z.array(
    z.object({ dreadcastId: z.string(), name: z.string() }).openapi('Player'),
  ),
});
export type PlayersResponse = z.infer<typeof PlayersResponse>;
