import { asc, eq, sql } from 'drizzle-orm';
import { z } from 'zod';

import { withUser, type Caller, type Db, type Tx } from '../../db/client.js';
import { decodeRows, single } from '../../db/rows.js';
import { diver, player } from '../../db/schema.js';
import type { DiverRepo } from './diver.repo.js';
import { Diver } from './diver.schema.js';

const decode = decodeRows(z.array(Diver));

/** Rows of the personas the caller may know. */
const personas = sql`private.personas() AS known`;

const selectDivers = (tx: Tx) =>
  tx
    .select({
      dreadcastId: player.dreadcast_id,
      name: player.name,
      persona: sql<string | null>`known.persona`,
      avatarUrl: sql<string | null>`known.avatar_url`,
      specialties: diver.specialties,
      naturalUba: diver.natural_uba,
      equipmentUba: diver.equipment_uba,
      updatedAt: diver.updated_at,
    })
    .from(diver)
    .innerJoin(player, eq(player.dreadcast_id, diver.player_id))
    .leftJoin(personas, sql`known.player_id = ${diver.player_id}`)
    .$dynamic();

const getDiver = async (tx: Tx, dreadcastId: string) =>
  single(
    decode(await selectDivers(tx).where(eq(diver.player_id, dreadcastId))),
  );

export const makeDiverRepo = (db: Db, caller: Caller): DiverRepo => ({
  list: () =>
    withUser(db, caller, async (tx) =>
      decode(await selectDivers(tx).orderBy(sql`lower(${player.name})`)),
    ),
  get: (dreadcastId) => withUser(db, caller, (tx) => getDiver(tx, dreadcastId)),
  saveOwn: (payload) =>
    withUser(db, caller, async (tx) => {
      const values = {
        persona: payload.persona,
        avatar_url: payload.avatarUrl,
        specialties: payload.specialties,
        natural_uba: payload.naturalUba,
        equipment_uba: payload.equipmentUba,
      };
      await tx
        .insert(diver)
        .values({ player_id: caller.dreadcastId, ...values })
        .onConflictDoUpdate({
          target: diver.player_id,
          set: { ...values, updated_at: sql`now()` },
        });
      return getDiver(tx, caller.dreadcastId);
    }),
  players: () =>
    withUser(db, caller, (tx) =>
      tx
        .select({ dreadcastId: player.dreadcast_id, name: player.name })
        .from(player)
        .orderBy(asc(sql`lower(${player.name})`)),
    ),
});
