// Tables of the app. Keep it in sync with the migrations: change this file,
// then run `pnpm db:generate --name <change>`. Policies, grants and SQL
// functions are written by hand in the generated migration.

import { sql } from 'drizzle-orm';
import {
  check,
  index,
  pgPolicy,
  pgSchema,
  pgTable,
  text,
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
