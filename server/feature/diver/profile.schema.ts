import { z } from '@hono/zod-openapi';

import { DiveProgram, Location } from '../dive/dive.schema.js';
import {
  PROFILE_NAME_MAX,
  PROFILE_PROGRAMS_MAX,
  PROFILE_ROLES,
} from './diver.rules.js';
import { Diver, Uba } from './diver.schema.js';

/** A way of diving: a post, an equipment and what is taken along. */
export const DiverProfile = z
  .object({
    id: z.string(),
    name: z.string(),
    /** null: any post. */
    role: z.enum(PROFILE_ROLES).nullable(),
    equipmentUba: z.number(),
    /** The one applied to the dives, unless a post calls for another. */
    isFavorite: z.boolean(),
    programs: z.array(DiveProgram),
  })
  .openapi('DiverProfile');
export type DiverProfile = z.infer<typeof DiverProfile>;

export const DIVER_CHANGES = [
  'fiche',
  'profil_ajoute',
  'profil',
  'profil_retire',
] as const;

export const DiverChange = z.object({
  at: z.string(),
  kind: z.enum(DIVER_CHANGES),
  editorName: z.string(),
  /** null: the sheet itself. */
  profileName: z.string().nullable(),
});
export type DiverChange = z.infer<typeof DiverChange>;

export const DiverSheet = z
  .object({
    dreadcastId: z.string(),
    name: z.string(),
    /** null: nobody filled it yet. */
    diver: Diver.nullable(),
    /** What the caller may change. */
    access: z.object({ edit: z.boolean(), persona: z.boolean() }),
    /** Empty for those who may not change them. */
    profiles: z.array(DiverProfile),
    /** The last ones, newest first. Same readers. */
    changes: z.array(DiverChange),
  })
  .openapi('DiverSheet');
export type DiverSheet = z.infer<typeof DiverSheet>;

export const DiverSheetResponse = z.object({ sheet: DiverSheet });

export const ProfilePayload = z.object({
  name: z.string().trim().min(1).max(PROFILE_NAME_MAX),
  role: z.enum(PROFILE_ROLES).nullable(),
  equipmentUba: Uba,
  /** There is always one: taking it away changes nothing. */
  isFavorite: z.boolean(),
  programs: z
    .array(z.object({ id: z.uuid(), location: Location }))
    .max(PROFILE_PROGRAMS_MAX)
    .refine(
      (programs) =>
        new Set(programs.map(({ id }) => id)).size === programs.length,
    ),
});
export type ProfilePayload = z.infer<typeof ProfilePayload>;
