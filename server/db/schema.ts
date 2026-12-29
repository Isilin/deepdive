// Tables of the app. Keep it in sync with the migrations: change this file,
// then run `pnpm db:generate --name <change>`. Policies, grants and SQL
// functions are written by hand in the generated migration.

import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  foreignKey,
  index,
  integer,
  pgPolicy,
  pgSchema,
  pgTable,
  primaryKey,
  smallint,
  text,
  unique,
  uniqueIndex,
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
 * everyone signed in, but for the persona and its avatar: never select these
 * two columns, private.personas and private.live_personas say who may read
 * them. Storage and CPU are computed from the UBA
 * (feature/diver/diver.rules.ts), never stored.
 */
export const diver = pgTable(
  'diver',
  {
    player_id: text()
      .primaryKey()
      .notNull()
      .references(() => player.dreadcast_id, { onDelete: 'cascade' }),
    /** Name in the Matrix: a secret. null: not said yet. */
    persona: text(),
    /** Portrait of the persona, as secret as its name. */
    avatar_url: text(),
    /** Unused since 0008, see diver_profile: to drop with equipment_uba. */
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
 * A way of diving: a post, the equipment worn for it, and the programs taken
 * along. The favorite one is applied to the dives; its post and its bonus are
 * public, what it takes along is not.
 */
export const diver_profile = pgTable(
  'diver_profile',
  {
    id: uuid()
      .primaryKey()
      .default(sql`gen_random_uuid()`)
      .notNull(),
    player_id: text()
      .notNull()
      .references(() => diver.player_id, { onDelete: 'cascade' }),
    name: text().notNull(),
    /** null: any post. The lead is not one. */
    role: text(),
    equipment_uba: integer().default(0).notNull(),
    favorite: boolean().default(false).notNull(),
    created_at: timestamptz()
      .default(sql`now()`)
      .notNull(),
  },
  (table) => [
    index('diver_profile_player_id_idx').on(table.player_id),
    uniqueIndex('diver_profile_favorite_key')
      .on(table.player_id)
      .where(sql`favorite`),
    pgPolicy('Players read the favorites, and what they may edit', {
      as: 'permissive',
      for: 'select',
      to: ['authenticated'],
      using: sql`favorite OR private.can_edit_diver(player_id)`,
    }),
    check(
      'valid_diver_profile_name',
      sql`(char_length(btrim(name)) >= 1) AND (char_length(name) <= 40)`,
    ),
    check(
      'valid_diver_profile_role',
      sql`role = ANY (ARRAY['operateur'::text, 'eclaireur'::text, 'offensif'::text, 'defensif'::text, 'soutien'::text, 'mobilite'::text])`,
    ),
    check('valid_diver_profile_uba', sql`equipment_uba BETWEEN 0 AND 2000`),
  ],
);

export const diver_profile_program = pgTable(
  'diver_profile_program',
  {
    profile_id: uuid()
      .notNull()
      .references(() => diver_profile.id, { onDelete: 'cascade' }),
    program_id: uuid()
      .notNull()
      .references(() => program.id, { onDelete: 'cascade' }),
    location: text().notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.profile_id, table.program_id] }),
    index('diver_profile_program_program_id_idx').on(table.program_id),
    pgPolicy('Those who may edit a sheet read its loadouts', {
      as: 'permissive',
      for: 'select',
      to: ['authenticated'],
      using: sql`EXISTS (SELECT FROM public.diver_profile p WHERE p.id = profile_id AND private.can_edit_diver(p.player_id))`,
    }),
    check(
      'valid_diver_profile_program_location',
      sql`location = ANY (ARRAY['embarque'::text, 'stocke'::text])`,
    ),
  ],
);

/** Who changed a sheet, and when. */
export const diver_change = pgTable(
  'diver_change',
  {
    id: integer().generatedAlwaysAsIdentity().primaryKey(),
    player_id: text()
      .notNull()
      .references(() => diver.player_id, { onDelete: 'cascade' }),
    at: timestamptz()
      .default(sql`clock_timestamp()`)
      .notNull(),
    kind: text().notNull(),
    editor_name: text().notNull(),
    profile_name: text(),
    /** Told to the admins alone. */
    by_admin: boolean().default(false).notNull(),
  },
  (table) => [
    index('diver_change_player_id_idx').on(table.player_id),
    pgPolicy('Those who may edit a sheet read its changes', {
      as: 'permissive',
      for: 'select',
      to: ['authenticated'],
      using: sql`private.can_edit_diver(player_id) AND (NOT by_admin OR private.is_admin())`,
    }),
    check(
      'valid_diver_change_kind',
      sql`kind = ANY (ARRAY['fiche'::text, 'profil_ajoute'::text, 'profil'::text, 'profil_retire'::text])`,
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

/**
 * One place at a time, and the lead on top of it. The operator is not a diver:
 * nothing else (areTeamPlaces, feature/dive/dive.rules.ts).
 */
const PLACES_SQL = sql`(roles <@ ARRAY['chef'::text, 'operateur'::text, 'eclaireur'::text, 'offensif'::text, 'defensif'::text, 'soutien'::text, 'mobilite'::text]) AND (cardinality(roles) <= 2) AND (cardinality(roles) < 2 OR (roles[1] = 'chef'::text AND roles[2] <> 'chef'::text AND roles[2] <> 'operateur'::text))`;

/**
 * A dive being prepared: seen by its members and its creator. Creator,
 * leader (chef) and operator run it.
 */
export const dive = pgTable(
  'dive',
  {
    id: uuid().primaryKey().notNull(),
    name: text().notNull(),
    /** null: the date is still to be set. */
    scheduled_at: timestamptz(),
    objective: text().default('').notNull(),
    briefing: text().default('').notNull(),
    created_by: text().references(() => player.dreadcast_id, {
      onDelete: 'set null',
    }),
    created_at: timestamptz()
      .default(sql`now()`)
      .notNull(),
    /** Last change of the fields above or of the report, not of the team. */
    updated_at: timestamptz()
      .default(sql`now()`)
      .notNull(),
    /** null: still being prepared. Set by private.start_dive. */
    started_at: timestamptz(),
    /** Goes up with each change of the live dive: what a screen has seen. */
    revision: integer().default(0).notNull(),
    /** null: not closed. Set by private.end_dive. */
    ended_at: timestamptz(),
    /** What the team keeps of it, written once it is closed. */
    report: text().default('').notNull(),
    /** How it turned out, once closed. null: nobody said. */
    outcome: text(),
    /** Secret of the read-only link: private.shared_dive. null: no link. */
    share_token: text().unique(),
    /** Invitations sent before the launch still hold after it. */
    late_join: boolean().default(false).notNull(),
  },
  (table) => [
    index('dive_created_by_idx').on(table.created_by),
    pgPolicy('Members and creator read a dive', {
      as: 'permissive',
      for: 'select',
      to: ['authenticated'],
      using: sql`created_by = (SELECT private.user_id()) OR private.can_read_dive(id)`,
    }),
    pgPolicy('Players create dives', {
      as: 'permissive',
      for: 'insert',
      to: ['authenticated'],
      withCheck: sql`created_by = (SELECT private.user_id())`,
    }),
    pgPolicy('Managers change a dive', {
      as: 'permissive',
      for: 'update',
      to: ['authenticated'],
      using: sql`private.is_dive_manager(id)`,
      withCheck: sql`private.is_dive_manager(id)`,
    }),
    pgPolicy('Creators delete their dives', {
      as: 'permissive',
      for: 'delete',
      to: ['authenticated'],
      using: sql`created_by = (SELECT private.user_id())`,
    }),
    check(
      'valid_dive_name',
      sql`(char_length(btrim(name)) >= 1) AND (char_length(name) <= 80)`,
    ),
    check(
      'valid_dive_texts',
      sql`(char_length(objective) <= 200) AND (char_length(briefing) <= 4000)`,
    ),
    check('valid_dive_report', sql`char_length(report) <= 8000`),
    check('valid_dive_end', sql`ended_at IS NULL OR started_at IS NOT NULL`),
    check(
      'valid_dive_outcome',
      sql`outcome IS NULL OR (ended_at IS NOT NULL AND outcome = ANY (ARRAY['reussite'::text, 'partielle'::text, 'echec'::text, 'repli'::text, 'interrompue'::text, 'sans_objectif'::text]))`,
    ),
  ],
);

/** A player in a dive: their place, and whether they lead it. */
export const dive_member = pgTable(
  'dive_member',
  {
    dive_id: uuid()
      .notNull()
      .references(() => dive.id, { onDelete: 'cascade' }),
    player_id: text()
      .notNull()
      .references(() => player.dreadcast_id, { onDelete: 'cascade' }),
    roles: text()
      .array()
      .default(sql`'{}'::text[]`)
      .notNull(),
    /** What their loadout comes from; null: nothing, or a profile since gone. */
    profile_id: uuid().references(() => diver_profile.id, {
      onDelete: 'set null',
    }),
    /** Order of arrival: the team is listed by it. */
    arrival: integer().generatedAlwaysAsIdentity().notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.dive_id, table.player_id] }),
    index('dive_member_player_id_idx').on(table.player_id),
    index('dive_member_profile_id_idx').on(table.profile_id),
    // One leader per dive.
    uniqueIndex('dive_member_leader_key')
      .on(table.dive_id)
      .where(sql`'chef'::text = ANY (roles)`),
    pgPolicy('Members and creator read the team', {
      as: 'permissive',
      for: 'select',
      to: ['authenticated'],
      using: sql`private.can_read_dive(dive_id)`,
    }),
    pgPolicy('Managers add members', {
      as: 'permissive',
      for: 'insert',
      to: ['authenticated'],
      withCheck: sql`private.is_dive_manager(dive_id)`,
    }),
    pgPolicy('Managers give places', {
      as: 'permissive',
      for: 'update',
      to: ['authenticated'],
      using: sql`private.is_dive_manager(dive_id)`,
      withCheck: sql`private.is_dive_manager(dive_id)`,
    }),
    pgPolicy('Managers remove members, who may also leave', {
      as: 'permissive',
      for: 'delete',
      to: ['authenticated'],
      using: sql`player_id = (SELECT private.user_id()) OR private.is_dive_manager(dive_id)`,
    }),
    check('valid_dive_member_roles', PLACES_SQL),
  ],
);

/**
 * A program a member takes along: in the implant (embarque, counted in the
 * storage) or beside it (stocke). Written by the diver and the operator.
 */
export const dive_program = pgTable(
  'dive_program',
  {
    dive_id: uuid().notNull(),
    player_id: text().notNull(),
    program_id: uuid()
      .notNull()
      .references(() => program.id, { onDelete: 'cascade' }),
    location: text().notNull(),
  },
  (table) => [
    primaryKey({
      columns: [table.dive_id, table.player_id, table.program_id],
    }),
    foreignKey({
      name: 'dive_program_member_fk',
      columns: [table.dive_id, table.player_id],
      foreignColumns: [dive_member.dive_id, dive_member.player_id],
    }).onDelete('cascade'),
    index('dive_program_program_id_idx').on(table.program_id),
    pgPolicy('Members and creator read the loadouts', {
      as: 'permissive',
      for: 'select',
      to: ['authenticated'],
      using: sql`private.can_read_dive(dive_id)`,
    }),
    // The caller must see the program too: an operator does not discover a
    // diver's personal programs by trying them.
    pgPolicy('Divers and operator load programs', {
      as: 'permissive',
      for: 'insert',
      to: ['authenticated'],
      withCheck: sql`(player_id = (SELECT private.user_id()) OR private.is_dive_operator(dive_id)) AND private.can_use_program(program_id, player_id) AND private.can_read_program(program_id)`,
    }),
    pgPolicy('Divers and operator move programs', {
      as: 'permissive',
      for: 'update',
      to: ['authenticated'],
      using: sql`player_id = (SELECT private.user_id()) OR private.is_dive_operator(dive_id)`,
      withCheck: sql`player_id = (SELECT private.user_id()) OR private.is_dive_operator(dive_id)`,
    }),
    pgPolicy('Divers and operator unload programs', {
      as: 'permissive',
      for: 'delete',
      to: ['authenticated'],
      using: sql`player_id = (SELECT private.user_id()) OR private.is_dive_operator(dive_id)`,
    }),
    check(
      'valid_dive_program_location',
      sql`location = ANY (ARRAY['embarque'::text, 'stocke'::text])`,
    ),
  ],
);

/**
 * A member during the dive, as they were when it started or when they joined
 * it: a sheet corrected since changes nothing here. Filled and emptied by
 * private.start_dive, private.join_live and private.reset_dive.
 */
export const live_member = pgTable(
  'live_member',
  {
    dive_id: uuid().notNull(),
    player_id: text().notNull(),
    /**
     * Persona, or name of the player without a sheet. A secret, with its
     * avatar: read through private.live_personas alone.
     */
    name: text().notNull(),
    avatar_url: text(),
    /** null: no sheet, storage and CPU are unknown. */
    natural_uba: integer(),
    equipment_uba: integer(),
    pv: smallint().default(3).notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.dive_id, table.player_id] }),
    foreignKey({
      name: 'live_member_member_fk',
      columns: [table.dive_id, table.player_id],
      foreignColumns: [dive_member.dive_id, dive_member.player_id],
    }).onDelete('cascade'),
    pgPolicy('Members and creator follow the divers', {
      as: 'permissive',
      for: 'select',
      to: ['authenticated'],
      using: sql`private.can_read_dive(dive_id)`,
    }),
    pgPolicy('Divers and operator count the wounds', {
      as: 'permissive',
      for: 'update',
      to: ['authenticated'],
      using: sql`(player_id = (SELECT private.user_id()) OR private.is_dive_operator(dive_id)) AND private.is_dive_live(dive_id)`,
      withCheck: sql`(player_id = (SELECT private.user_id()) OR private.is_dive_operator(dive_id)) AND private.is_dive_live(dive_id)`,
    }),
    check('valid_live_pv', sql`pv BETWEEN 0 AND 3`),
  ],
);

/**
 * A program during the dive, in the version it had when it was loaded. No
 * link to the program: its author may delete it, the dive keeps what it used.
 * A swap stays here; private.load_live and private.unload_live correct the
 * loadout, of the preparation too.
 */
export const live_program = pgTable(
  'live_program',
  {
    dive_id: uuid().notNull(),
    player_id: text().notNull(),
    program_id: uuid().notNull(),
    location: text().notNull(),
    /** CPU taken while it runs; null: off. */
    active_cpu: smallint(),
    name: text().notNull(),
    type: text().notNull(),
    version_label: text().notNull(),
    class: smallint().notNull(),
    class_min: smallint(),
    class_max: smallint(),
    variable_cpu: boolean().notNull(),
    scope: text(),
    validated: boolean().notNull(),
  },
  (table) => [
    primaryKey({
      columns: [table.dive_id, table.player_id, table.program_id],
    }),
    foreignKey({
      name: 'live_program_member_fk',
      columns: [table.dive_id, table.player_id],
      foreignColumns: [live_member.dive_id, live_member.player_id],
    }).onDelete('cascade'),
    pgPolicy('Members and creator follow the programs', {
      as: 'permissive',
      for: 'select',
      to: ['authenticated'],
      using: sql`private.can_read_dive(dive_id)`,
    }),
    pgPolicy('Divers and operator run the programs', {
      as: 'permissive',
      for: 'update',
      to: ['authenticated'],
      using: sql`(player_id = (SELECT private.user_id()) OR private.is_dive_operator(dive_id)) AND private.is_dive_live(dive_id)`,
      withCheck: sql`(player_id = (SELECT private.user_id()) OR private.is_dive_operator(dive_id)) AND private.is_dive_live(dive_id)`,
    }),
    check(
      'valid_live_program_state',
      sql`(location = 'embarque'::text) OR (location = 'stocke'::text AND active_cpu IS NULL)`,
    ),
    check('valid_live_program_cpu', sql`active_cpu BETWEEN 1 AND 10`),
  ],
);

/**
 * Journal of a dive, with the names of the players at that moment, never their
 * personas. Only private.log_live writes it, in the name of the caller.
 */
export const dive_event = pgTable(
  'dive_event',
  {
    id: integer().primaryKey().generatedAlwaysAsIdentity(),
    dive_id: uuid()
      .notNull()
      .references(() => dive.id, { onDelete: 'cascade' }),
    at: timestamptz()
      .default(sql`clock_timestamp()`)
      .notNull(),
    kind: text().notNull(),
    actor_id: text().references(() => player.dreadcast_id, {
      onDelete: 'set null',
    }),
    actor_name: text().notNull(),
    /** Who it happened to. */
    member_id: text(),
    member_name: text(),
    program_name: text(),
    /** The program that left the implant in a swap. */
    other_program_name: text(),
    /** PV left, CPU taken, or minutes the clock gained. */
    value: smallint(),
    /** New places of the member. */
    roles: text().array(),
  },
  (table) => [
    index('dive_event_dive_id_idx').on(table.dive_id, table.id),
    pgPolicy('Members and creator read the journal', {
      as: 'permissive',
      for: 'select',
      to: ['authenticated'],
      using: sql`private.can_read_dive(dive_id)`,
    }),
    check(
      'valid_dive_event_kind',
      sql`kind = ANY (ARRAY['debut'::text, 'blessure'::text, 'soin'::text, 'active'::text, 'coupe'::text, 'echange'::text, 'poste'::text, 'fin'::text, 'reprise'::text, 'arrivee'::text, 'depart'::text, 'stocke'::text, 'retrait'::text, 'heure'::text])`,
    ),
  ],
);

/** A team kept from one dive to the next, for its owner alone. */
export const crew_preset = pgTable(
  'crew_preset',
  {
    id: uuid().primaryKey().notNull(),
    owner_id: text()
      .notNull()
      .references(() => player.dreadcast_id, { onDelete: 'cascade' }),
    name: text().notNull(),
    created_at: timestamptz()
      .default(sql`now()`)
      .notNull(),
    updated_at: timestamptz()
      .default(sql`now()`)
      .notNull(),
  },
  (table) => [
    index('crew_preset_owner_id_idx').on(table.owner_id),
    pgPolicy('Owners keep their crews', {
      as: 'permissive',
      for: 'all',
      to: ['authenticated'],
      using: sql`owner_id = (SELECT private.user_id())`,
      withCheck: sql`owner_id = (SELECT private.user_id())`,
    }),
    pgPolicy('Members read a crew', {
      as: 'permissive',
      for: 'select',
      to: ['authenticated'],
      using: sql`private.can_read_crew(id)`,
    }),
    check(
      'valid_crew_name',
      sql`(char_length(btrim(name)) >= 1) AND (char_length(name) <= 80)`,
    ),
  ],
);

export const crew_preset_member = pgTable(
  'crew_preset_member',
  {
    crew_id: uuid()
      .notNull()
      .references(() => crew_preset.id, { onDelete: 'cascade' }),
    player_id: text()
      .notNull()
      .references(() => player.dreadcast_id, { onDelete: 'cascade' }),
    position: smallint().notNull(),
    roles: text()
      .array()
      .default(sql`'{}'::text[]`)
      .notNull(),
    /**
     * The answer of the player; the owner needs none. Written by
     * private.fill_crew, answer_crew and invite_to_crew_again.
     */
    status: text().default('pending').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.crew_id, table.player_id] }),
    pgPolicy('Members read their crew', {
      as: 'permissive',
      for: 'select',
      to: ['authenticated'],
      using: sql`private.can_read_crew(crew_id) AND (status <> 'declined'::text OR private.is_admin())`,
    }),
    pgPolicy('Members leave their crew', {
      as: 'permissive',
      for: 'delete',
      to: ['authenticated'],
      using: sql`player_id = (SELECT private.user_id())`,
    }),
    check(
      'valid_crew_member_status',
      sql`status = ANY (ARRAY['pending'::text, 'accepted'::text, 'declined'::text])`,
    ),
    index('crew_preset_member_player_id_idx').on(table.player_id),
    uniqueIndex('crew_preset_member_leader_key')
      .on(table.crew_id)
      .where(sql`'chef'::text = ANY (roles)`),
    pgPolicy('Owners fill their crews', {
      as: 'permissive',
      for: 'all',
      to: ['authenticated'],
      using: sql`EXISTS (SELECT FROM public.crew_preset c WHERE c.id = crew_id AND c.owner_id = (SELECT private.user_id()))`,
      withCheck: sql`EXISTS (SELECT FROM public.crew_preset c WHERE c.id = crew_id AND c.owner_id = (SELECT private.user_id()))`,
    }),
    check('valid_crew_member_roles', PLACES_SQL),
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

/**
 * A player asked to join a dive, until they do: dive_member takes over. Read
 * by those who run the dive; the player sees theirs through
 * private.dive_invitations. Written by private.invite_to_dive,
 * invite_observer, join_crew, join_former_team and answer_dive.
 */
export const dive_invitation = pgTable(
  'dive_invitation',
  {
    dive_id: uuid()
      .notNull()
      .references(() => dive.id, { onDelete: 'cascade' }),
    player_id: text()
      .notNull()
      .references(() => player.dreadcast_id, { onDelete: 'cascade' }),
    invited_by: text().references(() => player.dreadcast_id, {
      onDelete: 'set null',
    }),
    /** Places they get when they accept. */
    roles: text()
      .array()
      .default(sql`'{}'::text[]`)
      .notNull(),
    /** Asked to watch it, not to dive: dive_observer takes over. */
    observer: boolean().default(false).notNull(),
    /** Kept to tell those who run the dive, until they ask again. */
    declined: boolean().default(false).notNull(),
    /** Prepared like that dive: they get back what they took along there. */
    source_id: uuid().references(() => dive.id, { onDelete: 'set null' }),
    /** Asked before the launch, it may no longer hold: see dive.late_join. */
    created_at: timestamptz()
      .default(sql`now()`)
      .notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.dive_id, table.player_id] }),
    index('dive_invitation_player_id_idx').on(table.player_id),
    index('dive_invitation_source_id_idx').on(table.source_id),
    pgPolicy('Managers read the invitations', {
      as: 'permissive',
      for: 'select',
      to: ['authenticated'],
      using: sql`private.is_dive_manager(dive_id) OR private.is_admin()`,
    }),
    pgPolicy('Managers cancel an invitation', {
      as: 'permissive',
      for: 'delete',
      to: ['authenticated'],
      using: sql`private.is_dive_manager(dive_id)`,
    }),
    check('valid_dive_invitation_roles', PLACES_SQL),
  ],
);

/**
 * Players who watch a dive: they read what its team does, and change nothing.
 * Nobody is a member and an observer at once. Written by
 * private.invite_observer and answer_dive.
 */
export const dive_observer = pgTable(
  'dive_observer',
  {
    dive_id: uuid()
      .notNull()
      .references(() => dive.id, { onDelete: 'cascade' }),
    player_id: text()
      .notNull()
      .references(() => player.dreadcast_id, { onDelete: 'cascade' }),
    created_at: timestamptz()
      .default(sql`now()`)
      .notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.dive_id, table.player_id] }),
    index('dive_observer_player_id_idx').on(table.player_id),
    pgPolicy('Those who read a dive know who watches it', {
      as: 'permissive',
      for: 'select',
      to: ['authenticated'],
      using: sql`private.can_read_dive(dive_id)`,
    }),
    pgPolicy('Managers remove observers, who may also leave', {
      as: 'permissive',
      for: 'delete',
      to: ['authenticated'],
      using: sql`private.is_dive_manager(dive_id) OR player_id = (SELECT private.user_id())`,
    }),
  ],
);

/**
 * Players who add this one to their dives without asking. A secret of its
 * owner: nobody is told whether they are on it.
 */
export const trusted_player = pgTable(
  'trusted_player',
  {
    player_id: text()
      .notNull()
      .references(() => player.dreadcast_id, { onDelete: 'cascade' }),
    trusted_id: text()
      .notNull()
      .references(() => player.dreadcast_id, { onDelete: 'cascade' }),
  },
  (table) => [
    primaryKey({ columns: [table.player_id, table.trusted_id] }),
    pgPolicy('Players keep their own list', {
      as: 'permissive',
      for: 'all',
      to: ['authenticated'],
      using: sql`player_id = (SELECT private.user_id())`,
      withCheck: sql`player_id = (SELECT private.user_id())`,
    }),
    check('valid_trusted_player', sql`player_id <> trusted_id`),
  ],
);
