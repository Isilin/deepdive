import { z } from '@hono/zod-openapi';

import { DreadcastId, HttpsUrl } from '../../platform/fields.js';
import {
  AUTHORS_MAX,
  CLASS_MAX,
  PROGRAM_NAME_MAX,
  PROGRAM_SCOPES,
  PROGRAM_TEXT_MAX,
  PROGRAM_TYPES,
  PROGRAM_VISIBILITIES,
  VERSION_LABEL_MAX,
} from './program.rules.js';

const Type = z.enum(PROGRAM_TYPES);
const Scope = z.enum(PROGRAM_SCOPES);
const Visibility = z.enum(PROGRAM_VISIBILITIES);

export const ProgramAuthor = z
  .object({
    /** The player's name once linked, else the name as typed. */
    name: z.string(),
    /** null: no account is linked to this name. */
    dreadcastId: z.string().nullable(),
  })
  .openapi('ProgramAuthor');
export type ProgramAuthor = z.infer<typeof ProgramAuthor>;

/** A program in the lists, with its current version. */
export const ProgramSummary = z
  .object({
    id: z.string(),
    name: z.string(),
    type: Type,
    visibility: Visibility,
    versionNumber: z.number(),
    versionLabel: z.string(),
    /** Cost, in storage as in CPU. */
    class: z.number(),
    classMin: z.number().nullable(),
    classMax: z.number().nullable(),
    variableCpu: z.boolean(),
    scope: Scope.nullable(),
    description: z.string(),
    effect: z.string(),
    validated: z.boolean(),
    authors: z.array(ProgramAuthor),
    /** What the caller is to the program. */
    relation: z.enum(['author', 'given']).nullable(),
    canEdit: z.boolean(),
  })
  .openapi('ProgramSummary');
export type ProgramSummary = z.infer<typeof ProgramSummary>;

export const ProgramVersion = z
  .object({
    number: z.number(),
    label: z.string(),
    changes: z.string(),
    class: z.number(),
    classMin: z.number().nullable(),
    classMax: z.number().nullable(),
    variableCpu: z.boolean(),
    scope: Scope.nullable(),
    description: z.string(),
    effect: z.string(),
    usage: z.string(),
    validated: z.boolean(),
    createdAt: z.string(),
  })
  .openapi('ProgramVersion');
export type ProgramVersion = z.infer<typeof ProgramVersion>;

export const ProgramDetail = ProgramSummary.extend({
  imageUrl: z.string().nullable(),
  sourceUrl: z.string().nullable(),
  imported: z.boolean(),
  /** Newest first: the first one is the current version. */
  versions: z.array(ProgramVersion).min(1),
  /** Who the program is given to: its authors only, null for the others. */
  grants: z
    .array(z.object({ dreadcastId: z.string(), name: z.string() }))
    .nullable(),
}).openapi('ProgramDetail');
export type ProgramDetail = z.infer<typeof ProgramDetail>;

export const ProgramsResponse = z.object({ programs: z.array(ProgramSummary) });
export const ProgramResponse = z.object({ program: ProgramDetail });

const Text = z.string().trim().max(PROGRAM_TEXT_MAX);
const ProgramClass = z.number().int().min(1).max(CLASS_MAX);

export const VersionPayload = z
  .object({
    label: z.string().trim().min(1).max(VERSION_LABEL_MAX),
    changes: Text,
    class: ProgramClass,
    classMin: ProgramClass.nullable(),
    classMax: ProgramClass.nullable(),
    variableCpu: z.boolean(),
    scope: Scope.nullable(),
    description: Text,
    effect: Text,
    usage: Text,
    validated: z.boolean(),
  })
  .refine(
    ({ classMin, classMax }) =>
      classMin === null
        ? classMax === null
        : classMax !== null && classMin < classMax,
    { path: ['classMax'] },
  );
export type VersionPayload = z.infer<typeof VersionPayload>;

export const IdentityPayload = z.object({
  name: z.string().trim().min(1).max(PROGRAM_NAME_MAX),
  type: Type,
  imageUrl: HttpsUrl.nullable(),
  sourceUrl: HttpsUrl.nullable(),
});

export const CreateProgramPayload = IdentityPayload.extend({
  visibility: Visibility,
  version: VersionPayload,
});
export type CreateProgramPayload = z.infer<typeof CreateProgramPayload>;

export const UpdateProgramPayload = IdentityPayload.extend({
  /** The version being corrected: refused if another one came out since. */
  versionNumber: z.number().int().min(1),
  version: VersionPayload,
});
export type UpdateProgramPayload = z.infer<typeof UpdateProgramPayload>;

export const PublishVersionPayload = z.object({ version: VersionPayload });
export const VisibilityPayload = z.object({ visibility: Visibility });

const AuthorEntry = z.union([
  z.object({ dreadcastId: DreadcastId }),
  z.object({ name: z.string().trim().min(1).max(PROGRAM_NAME_MAX) }),
]);
export type AuthorEntry = z.infer<typeof AuthorEntry>;

export const AuthorsPayload = z.object({
  authors: z
    .array(AuthorEntry)
    .min(1)
    .max(AUTHORS_MAX)
    .refine(
      (authors) =>
        new Set(
          authors.map((author) =>
            'dreadcastId' in author
              ? `#${author.dreadcastId}`
              : author.name.toLowerCase(),
          ),
        ).size === authors.length,
    ),
});

/** Names of the shared catalogue without an account behind (admins). */
export const UnlinkedAuthorsResponse = z.object({
  authors: z.array(
    z
      .object({ name: z.string(), programs: z.array(z.string()) })
      .openapi('UnlinkedAuthor'),
  ),
});
export type UnlinkedAuthor = z.infer<
  typeof UnlinkedAuthorsResponse
>['authors'][number];

export const LinkAuthorPayload = z.object({
  name: z.string().min(1).max(PROGRAM_NAME_MAX),
  dreadcastId: DreadcastId,
});
export const LinkAuthorResponse = z.object({ linked: z.number() });
