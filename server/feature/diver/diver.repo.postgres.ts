import { and, asc, desc, eq, sql } from 'drizzle-orm';
import { z } from 'zod';

import { withUser, type Caller, type Db, type Tx } from '../../db/client.js';
import { decodeRows, firstOrNull } from '../../db/rows.js';
import {
  diver,
  diver_change,
  diver_profile,
  player,
  program,
} from '../../db/schema.js';
import {
  forbidden,
  notFound,
  unprocessable,
} from '../../platform/http-errors.js';
import { byName } from '../dive/dive.rules.js';
import { DiveProgram } from '../dive/dive.schema.js';
import type { DiverRepo } from './diver.repo.js';
import { PROFILES_MAX } from './diver.rules.js';
import { Diver } from './diver.schema.js';
import { DiverSheet, type ProfilePayload } from './profile.schema.js';

/** Changes told on a sheet. */
export const CHANGES_SHOWN = 10;

const decodeDivers = decodeRows(z.array(Diver));
const decodeSheet = decodeRows(DiverSheet);
const decodePrograms = decodeRows(
  z.array(DiveProgram.extend({ profileId: z.string() })),
);
const decodeAccess = decodeRows(
  z.array(z.object({ edit: z.boolean(), persona: z.boolean() })).length(1),
);

/** Rows of the personas the caller may know. */
const personas = sql`private.personas() AS known`;

const selectDivers = (tx: Tx) =>
  tx
    .select({
      dreadcastId: player.dreadcast_id,
      name: player.name,
      persona: sql<string | null>`known.persona`,
      avatarUrl: sql<string | null>`known.avatar_url`,
      role: diver_profile.role,
      naturalUba: diver.natural_uba,
      equipmentUba: sql<number>`coalesce(${diver_profile.equipment_uba}, 0)`,
    })
    .from(diver)
    .innerJoin(player, eq(player.dreadcast_id, diver.player_id))
    .leftJoin(
      diver_profile,
      and(eq(diver_profile.player_id, diver.player_id), diver_profile.favorite),
    )
    .leftJoin(personas, sql`known.player_id = ${diver.player_id}`)
    .$dynamic();

const accessTo = async (tx: Tx, dreadcastId: string) => {
  const { rows } = await tx.execute(sql`
    SELECT private.can_edit_diver(${dreadcastId}) AS edit,
      private.can_edit_persona(${dreadcastId}) AS persona
  `);
  return decodeAccess(rows)[0] ?? { edit: false, persona: false };
};

const requireEditor = async (tx: Tx, dreadcastId: string) => {
  const access = await accessTo(tx, dreadcastId);
  if (!access.edit) {
    throw forbidden('Vous ne pouvez pas modifier cette fiche.');
  }
  return access;
};

const profilesOf = async (tx: Tx, dreadcastId: string) => {
  const profiles = await tx
    .select({
      id: diver_profile.id,
      name: diver_profile.name,
      role: diver_profile.role,
      equipmentUba: diver_profile.equipment_uba,
      isFavorite: diver_profile.favorite,
    })
    .from(diver_profile)
    .where(eq(diver_profile.player_id, dreadcastId))
    .orderBy(
      desc(diver_profile.favorite),
      asc(diver_profile.created_at),
      asc(diver_profile.id),
    );
  const { rows } = await tx.execute(sql`
    SELECT profile_id AS "profileId", id, location, name, type,
      version_label AS "versionLabel", class, class_min AS "classMin",
      class_max AS "classMax", variable_cpu AS "variableCpu", scope,
      validated, usable, readable
    FROM private.profile_programs(${dreadcastId})
  `);
  const byProfile = new Map<string, DiveProgram[]>();
  for (const { profileId, ...loaded } of byName(decodePrograms(rows))) {
    byProfile.set(profileId, [...(byProfile.get(profileId) ?? []), loaded]);
  }
  return profiles.map((profile) => ({
    ...profile,
    programs: byProfile.get(profile.id) ?? [],
  }));
};

const getSheet = async (tx: Tx, dreadcastId: string) => {
  const identity = firstOrNull(
    await tx
      .select({ dreadcastId: player.dreadcast_id, name: player.name })
      .from(player)
      .where(eq(player.dreadcast_id, dreadcastId)),
  );
  if (!identity) {
    throw notFound('Ce joueur n’existe pas dans DC DeepDive.');
  }
  const access = await accessTo(tx, dreadcastId);
  return decodeSheet({
    ...identity,
    access,
    diver: firstOrNull(
      await selectDivers(tx).where(eq(diver.player_id, dreadcastId)),
    ),
    profiles: access.edit ? await profilesOf(tx, dreadcastId) : [],
    // Hidden from those who may not change the sheet.
    changes: await tx
      .select({
        at: diver_change.at,
        kind: diver_change.kind,
        editorName: diver_change.editor_name,
        profileName: diver_change.profile_name,
      })
      .from(diver_change)
      .where(eq(diver_change.player_id, dreadcastId))
      .orderBy(desc(diver_change.id))
      .limit(CHANGES_SHOWN),
  });
};

const usableIds = async (tx: Tx, dreadcastId: string) =>
  (
    await tx
      .select({ id: program.id })
      .from(program)
      .where(sql`private.can_use_program(${program.id}, ${dreadcastId})`)
  ).map(({ id }) => id);

/** What is already in the profile stays, even taken back or unknown. */
const requirePrograms = async (
  tx: Tx,
  dreadcastId: string,
  kept: ReadonlyArray<DiveProgram>,
  programs: ProfilePayload['programs'],
) => {
  const known = new Set(kept.map(({ id }) => id));
  const added = programs.filter(({ id }) => !known.has(id));
  if (added.length === 0) {
    return;
  }
  const usable = new Set(await usableIds(tx, dreadcastId));
  if (added.some(({ id }) => !usable.has(id))) {
    throw unprocessable('Ce plongeur n’a pas accès à l’un de ces programmes.');
  }
};

const UNKNOWN_PROFILE = 'Ce profil n’existe plus.';

export const makeDiverRepo = (db: Db, caller: Caller): DiverRepo => ({
  list: () =>
    withUser(db, caller, async (tx) =>
      decodeDivers(await selectDivers(tx).orderBy(sql`lower(${player.name})`)),
    ),

  get: (dreadcastId) => withUser(db, caller, (tx) => getSheet(tx, dreadcastId)),

  save: (dreadcastId, { naturalUba, identity }) =>
    withUser(db, caller, async (tx) => {
      const access = await requireEditor(tx, dreadcastId);
      if (identity && !access.persona) {
        throw forbidden('La persona ne se modifie que pendant une plongée.');
      }
      await tx.execute(
        sql`SELECT private.save_diver(${dreadcastId}, ${naturalUba}::integer, ${identity !== undefined}::boolean, ${identity?.persona ?? null}, ${identity?.avatarUrl ?? null})`,
      );
      return getSheet(tx, dreadcastId);
    }),

  usablePrograms: (dreadcastId) =>
    withUser(db, caller, async (tx) => {
      await requireEditor(tx, dreadcastId);
      return usableIds(tx, dreadcastId);
    }),

  saveProfile: (dreadcastId, profileId, payload) =>
    withUser(db, caller, async (tx) => {
      await requireEditor(tx, dreadcastId);
      const profiles = await profilesOf(tx, dreadcastId);
      const current = profiles.find(({ id }) => id === profileId);
      if (profileId !== null && !current) {
        throw notFound(UNKNOWN_PROFILE);
      }
      if (profileId === null && profiles.length >= PROFILES_MAX) {
        throw unprocessable(`${PROFILES_MAX} profils au plus par plongeur.`);
      }
      await requirePrograms(
        tx,
        dreadcastId,
        current?.programs ?? [],
        payload.programs,
      );
      const { rows } = await tx.execute(
        sql`SELECT private.save_profile(${dreadcastId}, ${profileId}::uuid, ${payload.name}, ${payload.role}, ${payload.equipmentUba}::integer, ${payload.isFavorite}::boolean, ${JSON.stringify(payload.programs)}::jsonb) AS saved`,
      );
      if (rows[0]?.saved === null) {
        throw unprocessable('Remplissez d’abord la fiche du plongeur.');
      }
      return getSheet(tx, dreadcastId);
    }),

  removeProfile: (dreadcastId, profileId) =>
    withUser(db, caller, async (tx) => {
      await requireEditor(tx, dreadcastId);
      const { rows } = await tx.execute(
        sql`SELECT private.remove_profile(${dreadcastId}, ${profileId}::uuid) AS removed`,
      );
      if (!rows[0]?.removed) {
        throw notFound(UNKNOWN_PROFILE);
      }
      return getSheet(tx, dreadcastId);
    }),

  players: () =>
    withUser(db, caller, (tx) =>
      tx
        .select({ dreadcastId: player.dreadcast_id, name: player.name })
        .from(player)
        .orderBy(asc(sql`lower(${player.name})`)),
    ),
});
