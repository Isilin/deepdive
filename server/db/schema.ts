// Tables of the app. Keep it in sync with the migrations: change this file,
// then run `pnpm db:generate --name <change>`. Policies, grants and SQL
// functions are written by hand in the generated migration.

import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  index,
  integer,
  pgPolicy,
  pgSchema,
  pgTable,
  primaryKey,
  smallint,
  text,
  unique,
  uuid,
} from 'drizzle-orm/pg-core';

import { timestamptz } from './columns.js';

/**
 * A player: a Dreadcast character signed in through dc-auth (its login is
 * the character id). Created at the first sign-in; the name follows dc-auth
 * at each one. Every signed-in player sees the others, to put them in a
 * dive.
 */
export const player = pgTable(
  'player',
  {
    dreadcast_id: text().primaryKey().notNull(),
    name: text().notNull(),
    role: text().default('user').notNull(),
    created_at: timestamptz()
      .default(sql`now()`)
      .notNull(),
    last_seen_at: timestamptz(),
  },
  () => [
    pgPolicy('Signed-in players read players', {
      as: 'permissive',
      for: 'select',
      to: ['authenticated'],
      using: sql`true`,
    }),
    check('valid_player_dreadcast_id', sql`dreadcast_id ~ '^[0-9]{5}$'::text`),
    check(
      'valid_player_name',
      sql`(char_length(btrim(name)) >= 1) AND (char_length(name) <= 80)`,
    ),
    check(
      'valid_player_role',
      sql`role = ANY (ARRAY['admin'::text, 'user'::text])`,
    ),
  ],
);

/**
 * Sheet of a diver, one per player, written by the player alone and read by
 * everyone signed in. Storage and CPU are computed from the UBA
 * (feature/diver/diver.rules.ts), never stored.
 */
export const diver = pgTable(
  'diver',
  {
    player_id: text()
      .primaryKey()
      .notNull()
      .references(() => player.dreadcast_id, { onDelete: 'cascade' }),
    /** Name in the Matrix. */
    persona: text().notNull(),
    avatar_url: text(),
    specialties: text()
      .array()
      .default(sql`'{}'::text[]`)
      .notNull(),
    natural_uba: integer().default(0).notNull(),
    equipment_uba: integer().default(0).notNull(),
    created_at: timestamptz()
      .default(sql`now()`)
      .notNull(),
    updated_at: timestamptz()
      .default(sql`now()`)
      .notNull(),
  },
  () => [
    pgPolicy('Signed-in players read divers', {
      as: 'permissive',
      for: 'select',
      to: ['authenticated'],
      using: sql`true`,
    }),
    pgPolicy('Players create their own sheet', {
      as: 'permissive',
      for: 'insert',
      to: ['authenticated'],
      withCheck: sql`player_id = (SELECT private.user_id())`,
    }),
    pgPolicy('Players change their own sheet', {
      as: 'permissive',
      for: 'update',
      to: ['authenticated'],
      using: sql`player_id = (SELECT private.user_id())`,
      withCheck: sql`player_id = (SELECT private.user_id())`,
    }),
    check(
      'valid_diver_persona',
      sql`(char_length(btrim(persona)) >= 1) AND (char_length(persona) <= 60)`,
    ),
    check('valid_diver_avatar_url', sql`avatar_url ~ '^https://'::text`),
    check(
      'valid_diver_specialties',
      sql`specialties <@ ARRAY['chef'::text, 'operateur'::text, 'eclaireur'::text, 'offensif'::text, 'defensif'::text, 'soutien'::text, 'mobilite'::text]`,
    ),
    check(
      'valid_diver_uba',
      sql`(natural_uba BETWEEN 0 AND 2000) AND (equipment_uba BETWEEN 0 AND 2000)`,
    ),
  ],
);

/**
 * A program: what does not change from one version to the next. What it does
 * and costs is in its versions, the current one being the highest number.
 */
export const program = pgTable(
  'program',
  {
    id: uuid().primaryKey().notNull(),
    name: text().notNull(),
    type: text().notNull(),
    visibility: text().default('perso').notNull(),
    image_url: text(),
    source_url: text(),
    /** Who typed it in; null for an imported program. */
    created_by: text().references(() => player.dreadcast_id, {
      onDelete: 'set null',
    }),
    /** Key of an imported program: importing again changes nothing. */
    import_key: text().unique(),
    created_at: timestamptz()
      .default(sql`now()`)
      .notNull(),
    updated_at: timestamptz()
      .default(sql`now()`)
      .notNull(),
  },
  () => [
    pgPolicy('Players read the programs they can use', {
      as: 'permissive',
      for: 'select',
      to: ['authenticated'],
      using: sql`visibility = 'libre' OR (SELECT private.can_read_program(id))`,
    }),
    pgPolicy('Players create programs', {
      as: 'permissive',
      for: 'insert',
      to: ['authenticated'],
      withCheck: sql`created_by = (SELECT private.user_id()) AND import_key IS NULL`,
    }),
    // An admin looks after the shared catalogue, but only an author takes a
    // program out of it.
    pgPolicy('Authors change their programs, admins the shared ones', {
      as: 'permissive',
      for: 'update',
      to: ['authenticated'],
      using: sql`(SELECT private.is_program_author(id)) OR (visibility = 'libre' AND (SELECT private.is_admin()))`,
      withCheck: sql`(SELECT private.is_program_author(id)) OR (visibility = 'libre' AND (SELECT private.is_admin()))`,
    }),
    pgPolicy('Authors delete their programs, admins the shared ones', {
      as: 'permissive',
      for: 'delete',
      to: ['authenticated'],
      using: sql`(SELECT private.is_program_author(id)) OR (visibility = 'libre' AND (SELECT private.is_admin()))`,
    }),
    check(
      'valid_program_name',
      sql`(char_length(btrim(name)) >= 1) AND (char_length(name) <= 80)`,
    ),
    check(
      'valid_program_type',
      sql`type = ANY (ARRAY['Analyseur'::text, 'Blaster'::text, 'Booster'::text, 'Brouilleur'::text, 'Cloak'::text, 'Conditionner'::text, 'Crippler'::text, 'Curatif'::text, 'Databomb'::text, 'Décrypteur'::text, 'Killer'::text, 'Leurre'::text, 'Mirror'::text, 'Modulaire'::text, 'Pavlov'::text, 'Purge'::text, 'Ripper'::text, 'Shield'::text, 'Sonde'::text, 'Utilitaire'::text])`,
    ),
    check(
      'valid_program_visibility',
      sql`visibility = ANY (ARRAY['perso'::text, 'libre'::text])`,
    ),
    check('valid_program_image_url', sql`image_url ~ '^https://'::text`),
    check('valid_program_source_url', sql`source_url ~ '^https://'::text`),
  ],
);

/** What a program does and costs, version after version. */
export const program_version = pgTable(
  'program_version',
  {
    program_id: uuid()
      .notNull()
      .references(() => program.id, { onDelete: 'cascade' }),
    /** 1, 2, 3...: the highest is the current version. */
    number: integer().notNull(),
    /** As the author calls it: V1, 2.0... */
    label: text().notNull(),
    /** What this version changes. */
    changes: text().default('').notNull(),
    /** Cost of the program, in storage as in CPU. */
    class: smallint().notNull(),
    /** Range shown by the author (I-III): never used to count. */
    class_min: smallint(),
    class_max: smallint(),
    /** The CPU is chosen when the program is activated. */
    variable_cpu: boolean().default(false).notNull(),
    /** null: the author did not say. */
    scope: text(),
    description: text().default('').notNull(),
    effect: text().default('').notNull(),
    usage: text().default('').notNull(),
    /** Declared by the author: the compiler of the game accepted it. */
    validated: boolean().default(false).notNull(),
    created_at: timestamptz()
      .default(sql`now()`)
      .notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.program_id, table.number] }),
    pgPolicy('Players read the versions of the programs they can use', {
      as: 'permissive',
      for: 'select',
      to: ['authenticated'],
      using: sql`private.can_read_program(program_id)`,
    }),
    pgPolicy('Editors publish versions', {
      as: 'permissive',
      for: 'insert',
      to: ['authenticated'],
      withCheck: sql`private.can_edit_program(program_id) OR private.is_own_new_program(program_id)`,
    }),
    pgPolicy('Editors correct versions', {
      as: 'permissive',
      for: 'update',
      to: ['authenticated'],
      using: sql`private.can_edit_program(program_id)`,
      withCheck: sql`private.can_edit_program(program_id)`,
    }),
    check('valid_version_number', sql`number >= 1`),
    check(
      'valid_version_label',
      sql`(char_length(btrim(label)) >= 1) AND (char_length(label) <= 20)`,
    ),
    check(
      'valid_version_class',
      sql`(class BETWEEN 1 AND 10) AND ((class_min IS NULL) = (class_max IS NULL)) AND (class_min IS NULL OR (class_min >= 1 AND class_min < class_max AND class_max <= 10))`,
    ),
    check(
      'valid_version_scope',
      sql`scope = ANY (ARRAY['soi'::text, 'cible'::text, 'groupe'::text, 'zone'::text])`,
    ),
    check(
      'valid_version_texts',
      sql`(char_length(changes) <= 4000) AND (char_length(description) <= 4000) AND (char_length(effect) <= 4000) AND (char_length(usage) <= 4000)`,
    ),
  ],
);

/**
 * Authors of a program: a player, or a mere name (imported programs,
 * co-authors without an account) until an admin links it to a player.
 */
export const program_author = pgTable(
  'program_author',
  {
    id: uuid().primaryKey().defaultRandom().notNull(),
    program_id: uuid()
      .notNull()
      .references(() => program.id, { onDelete: 'cascade' }),
    position: smallint().notNull(),
    /** Name as typed; a linked author shows the player's name instead. */
    name: text().notNull(),
    player_id: text().references(() => player.dreadcast_id, {
      onDelete: 'set null',
    }),
  },
  (table) => [
    unique('program_author_player_key').on(table.program_id, table.player_id),
    index('program_author_player_id_idx').on(table.player_id),
    pgPolicy('Players read the authors of the programs they can use', {
      as: 'permissive',
      for: 'select',
      to: ['authenticated'],
      using: sql`private.can_read_program(program_id)`,
    }),
    pgPolicy('Editors add authors', {
      as: 'permissive',
      for: 'insert',
      to: ['authenticated'],
      withCheck: sql`private.can_edit_program(program_id) OR (private.is_own_new_program(program_id) AND player_id = private.user_id())`,
    }),
    pgPolicy('Editors change authors', {
      as: 'permissive',
      for: 'update',
      to: ['authenticated'],
      using: sql`private.can_edit_program(program_id)`,
      withCheck: sql`private.can_edit_program(program_id)`,
    }),
    pgPolicy('Editors remove authors', {
      as: 'permissive',
      for: 'delete',
      to: ['authenticated'],
      using: sql`private.can_edit_program(program_id)`,
    }),
    check(
      'valid_author_name',
      sql`(char_length(btrim(name)) >= 1) AND (char_length(name) <= 80)`,
    ),
  ],
);

/** Divers a personal program is given to: they can use it, not change it. */
export const program_grant = pgTable(
  'program_grant',
  {
    program_id: uuid()
      .notNull()
      .references(() => program.id, { onDelete: 'cascade' }),
    player_id: text()
      .notNull()
      .references(() => player.dreadcast_id, { onDelete: 'cascade' }),
    created_at: timestamptz()
      .default(sql`now()`)
      .notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.program_id, table.player_id] }),
    index('program_grant_player_id_idx').on(table.player_id),
    pgPolicy('Authors and receivers read grants', {
      as: 'permissive',
      for: 'select',
      to: ['authenticated'],
      using: sql`player_id = (SELECT private.user_id()) OR private.is_program_author(program_id)`,
    }),
    pgPolicy('Authors give their programs', {
      as: 'permissive',
      for: 'insert',
      to: ['authenticated'],
      withCheck: sql`private.is_program_author(program_id)`,
    }),
    pgPolicy('Authors take their programs back', {
      as: 'permissive',
      for: 'delete',
      to: ['authenticated'],
      using: sql`private.is_program_author(program_id)`,
    }),
  ],
);

export const privateSchema = pgSchema('private');

/**
 * Sign-in sessions of dc-auth's client (`sessionTableSql` of
 * @isilin/dc-auth-client): `user_id` is the player, `subject` dc-auth's id
 * of the account (back-channel logout). Only the server's own role reads
 * them: no grant to anon or authenticated, and no row level security.
 */
export const session = privateSchema.table(
  'session',
  {
    /** sha256 of the cookie token: the token itself is never stored. */
    token_hash: text().primaryKey().notNull(),
    user_id: text()
      .notNull()
      .references(() => player.dreadcast_id, { onDelete: 'cascade' }),
    subject: text().notNull(),
    id_token: text(),
    created_at: timestamptz()
      .default(sql`now()`)
      .notNull(),
    expires_at: timestamptz().notNull(),
    last_seen_at: timestamptz()
      .default(sql`now()`)
      .notNull(),
  },
  (table) => [
    index('session_subject_idx').on(table.subject),
    index('session_expires_at_idx').on(table.expires_at),
    index('session_user_id_idx').on(table.user_id),
  ],
);
