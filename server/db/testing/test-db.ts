import { PGlite } from '@electric-sql/pglite';
import { drizzle } from 'drizzle-orm/pglite';
import { fileURLToPath } from 'node:url';

import { makeDiverRepo } from '../../feature/diver/diver.repo.postgres.js';
import type { ProfileRole } from '../../feature/diver/diver.rules.js';
import { dbSchema, type Caller, type Db } from '../client.js';
import { migrate, type MigrationConnection } from '../migrate.js';

export const MIGRATIONS_DIR = fileURLToPath(
  new URL('../migrations', import.meta.url),
);

export interface TestDb {
  /** Application database: queries go through withAnon / withUser. */
  readonly db: Db;
  /** Superuser connection, for fixtures that bypass row level security. */
  readonly admin: PGlite;
  readonly close: () => Promise<void>;
}

/** A PGlite database as the migrations and the seeds expect one. */
export const pgliteConnection = (client: PGlite): MigrationConnection => ({
  query: (text, params) =>
    client.query<Record<string, unknown>>(text, params as Array<unknown>),
  exec: (text) => client.exec(text),
});

const migratedImage = async (): Promise<Blob> => {
  const client = await PGlite.create();
  await migrate(pgliteConnection(client), MIGRATIONS_DIR);
  const image = await client.dumpDataDir('none');
  await client.close();
  return image;
};

// Migrating takes time: done once per test file, each database then starts
// from a copy.
let image: Promise<Blob> | undefined;

/** A fresh in-memory Postgres (PGlite), migrated. */
export const makeTestDb = async (): Promise<TestDb> => {
  image ??= migratedImage();
  const admin = await PGlite.create({ loadDataDir: await image });
  return {
    db: drizzle(admin, { schema: dbSchema }) as unknown as Db,
    admin,
    close: () => admin.close(),
  };
};

/** Creates a player and returns its Dreadcast id. */
export const createPlayer = async (
  { admin }: TestDb,
  dreadcastId: string,
  {
    name = `Joueur ${dreadcastId}`,
    role = 'user',
  }: {
    name?: string;
    role?: 'admin' | 'user';
  } = {},
): Promise<string> => {
  await admin.query(
    'INSERT INTO public.player (dreadcast_id, name, role) VALUES ($1, $2, $3)',
    [dreadcastId, name, role],
  );
  return dreadcastId;
};

/** A sheet with one profile, saved by its owner. */
export const createSheet = async (
  { db }: TestDb,
  caller: Caller,
  {
    persona = null,
    naturalUba = 230,
    role = null,
    equipmentUba = 30,
  }: {
    persona?: string | null;
    naturalUba?: number;
    role?: ProfileRole | null;
    equipmentUba?: number;
  } = {},
): Promise<void> => {
  const divers = makeDiverRepo(db, caller);
  await divers.save(caller.dreadcastId, {
    naturalUba,
    identity: { persona, avatarUrl: null },
  });
  await divers.saveProfile(caller.dreadcastId, null, {
    name: 'Principal',
    role,
    equipmentUba,
    isFavorite: true,
    programs: [],
  });
};

/** These players join each other's dives without being asked. */
export const createTrust = async (
  { admin }: TestDb,
  ids: ReadonlyArray<string>,
): Promise<void> => {
  await admin.query(
    `INSERT INTO public.trusted_player (player_id, trusted_id)
     SELECT a, b FROM unnest($1::text[]) a, unnest($1::text[]) b WHERE a <> b`,
    [ids],
  );
};
