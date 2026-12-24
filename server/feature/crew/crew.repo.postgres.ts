import { asc, eq, inArray, sql } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';

import { withUser, type Caller, type Db, type Tx } from '../../db/client.js';
import { decodeRows, single } from '../../db/rows.js';
import {
  crew_preset,
  crew_preset_member,
  diver,
  player,
} from '../../db/schema.js';
import { notFound, unprocessable } from '../../platform/http-errors.js';
import type { CrewRepo } from './crew.repo.js';
import { Crew, type CrewPayload } from './crew.schema.js';

const decode = decodeRows(z.array(Crew));

const read = async (tx: Tx, id?: string) => {
  const crews = await tx
    .select({ id: crew_preset.id, name: crew_preset.name })
    .from(crew_preset)
    .where(id === undefined ? undefined : eq(crew_preset.id, id))
    .orderBy(sql`lower(${crew_preset.name})`, asc(crew_preset.id));
  const members = await tx
    .select({
      crewId: crew_preset_member.crew_id,
      dreadcastId: player.dreadcast_id,
      name: player.name,
      persona: diver.persona,
      roles: crew_preset_member.roles,
    })
    .from(crew_preset_member)
    .innerJoin(player, eq(player.dreadcast_id, crew_preset_member.player_id))
    .leftJoin(diver, eq(diver.player_id, crew_preset_member.player_id))
    .where(id === undefined ? undefined : eq(crew_preset_member.crew_id, id))
    .orderBy(asc(crew_preset_member.position));
  return decode(
    crews.map((crew) => ({
      ...crew,
      members: members
        .filter(({ crewId }) => crewId === crew.id)
        .map(({ crewId: _, ...member }) => member),
    })),
  );
};

/** Replaces the members; 422 when one is not a player. */
const fill = async (
  tx: Tx,
  id: string,
  members: CrewPayload['members'],
): Promise<void> => {
  const known = await tx
    .select({ id: player.dreadcast_id })
    .from(player)
    .where(
      inArray(
        player.dreadcast_id,
        members.map(({ dreadcastId }) => dreadcastId),
      ),
    );
  if (known.length !== members.length) {
    throw unprocessable('Un de ces joueurs n’existe plus dans DC DeepDive.');
  }
  await tx.delete(crew_preset_member).where(eq(crew_preset_member.crew_id, id));
  await tx.insert(crew_preset_member).values(
    members.map(({ dreadcastId, roles }, position) => ({
      crew_id: id,
      player_id: dreadcastId,
      position,
      roles,
    })),
  );
};

const requireOne = (changed: ReadonlyArray<unknown>) => {
  if (changed.length === 0) {
    throw notFound('Équipe type introuvable.');
  }
};

export const makeCrewRepo = (db: Db, caller: Caller): CrewRepo => ({
  list: () => withUser(db, caller, (tx) => read(tx)),

  create: ({ name, members }) =>
    withUser(db, caller, async (tx) => {
      const id = randomUUID();
      await tx
        .insert(crew_preset)
        .values({ id, owner_id: caller.dreadcastId, name });
      await fill(tx, id, members);
      return single(await read(tx, id));
    }),

  update: (id, { name, members }) =>
    withUser(db, caller, async (tx) => {
      requireOne(
        await tx
          .update(crew_preset)
          .set({ name, updated_at: sql`now()` })
          .where(eq(crew_preset.id, id))
          .returning({ id: crew_preset.id }),
      );
      await fill(tx, id, members);
      return single(await read(tx, id));
    }),

  remove: (id) =>
    withUser(db, caller, async (tx) => {
      requireOne(
        await tx
          .delete(crew_preset)
          .where(eq(crew_preset.id, id))
          .returning({ id: crew_preset.id }),
      );
    }),
});
