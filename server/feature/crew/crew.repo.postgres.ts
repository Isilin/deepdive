import { and, asc, eq, inArray, sql } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';

import { withUser, type Caller, type Db, type Tx } from '../../db/client.js';
import { decodeRows, single } from '../../db/rows.js';
import { crew_preset, crew_preset_member, player } from '../../db/schema.js';
import {
  conflict,
  notFound,
  unprocessable,
} from '../../platform/http-errors.js';
import type { CrewRepo } from './crew.repo.js';
import { Crew, type CrewPayload } from './crew.schema.js';

const decode = decodeRows(z.array(Crew));

/** Teams the caller may read, those they have not answered included. */
export const readCrews = async (tx: Tx, caller: Caller, id?: string) => {
  const crews = await tx
    .select({
      id: crew_preset.id,
      name: crew_preset.name,
      ownerId: player.dreadcast_id,
      ownerName: player.name,
    })
    .from(crew_preset)
    .innerJoin(player, eq(player.dreadcast_id, crew_preset.owner_id))
    .where(id === undefined ? undefined : eq(crew_preset.id, id))
    .orderBy(sql`lower(${crew_preset.name})`, asc(crew_preset.id));
  const members = await tx
    .select({
      crewId: crew_preset_member.crew_id,
      dreadcastId: player.dreadcast_id,
      name: player.name,
      roles: crew_preset_member.roles,
      status: crew_preset_member.status,
    })
    .from(crew_preset_member)
    .innerJoin(player, eq(player.dreadcast_id, crew_preset_member.player_id))
    .where(id === undefined ? undefined : eq(crew_preset_member.crew_id, id))
    .orderBy(asc(crew_preset_member.position));
  return decode(
    crews.map(({ ownerId, ownerName, ...crew }) => {
      const team = members
        .filter(({ crewId }) => crewId === crew.id)
        .map(({ crewId: _, ...member }) => ({
          ...member,
          // Nobody asks themself.
          status: member.dreadcastId === ownerId ? 'accepted' : member.status,
        }));
      const own = team.find(
        (member) => member.dreadcastId === caller.dreadcastId,
      );
      return {
        ...crew,
        owner: { dreadcastId: ownerId, name: ownerName },
        own: own?.status ?? null,
        members: team,
      };
    }),
  );
};

/** Replaces the members of a team of the caller; 422 for an unknown player. */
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
  await tx.execute(
    sql`SELECT private.fill_crew(${id}::uuid, ${JSON.stringify(members)}::text::jsonb)`,
  );
};

const requireOne = (changed: ReadonlyArray<unknown>) => {
  if (changed.length === 0) {
    throw notFound('Équipe introuvable.');
  }
};

export const makeCrewRepo = (db: Db, caller: Caller): CrewRepo => ({
  list: () =>
    withUser(db, caller, async (tx) =>
      (await readCrews(tx, caller)).filter(({ own }) => own !== 'pending'),
    ),

  create: ({ name, members }) =>
    withUser(db, caller, async (tx) => {
      const id = randomUUID();
      await tx
        .insert(crew_preset)
        .values({ id, owner_id: caller.dreadcastId, name });
      await fill(tx, id, members);
      return single(await readCrews(tx, caller, id));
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
      return single(await readCrews(tx, caller, id));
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

  inviteAgain: (id, dreadcastId) =>
    withUser(db, caller, async (tx) => {
      const { rows } = await tx.execute(
        sql`SELECT private.invite_to_crew_again(${id}::uuid, ${dreadcastId}) AS invited`,
      );
      if (!rows[0]?.invited) {
        throw conflict('Cette personne n’a pas refusé l’invitation.');
      }
      return single(await readCrews(tx, caller, id));
    }),

  leave: (id) =>
    withUser(db, caller, async (tx) => {
      requireOne(
        await tx
          .delete(crew_preset_member)
          .where(
            and(
              eq(crew_preset_member.crew_id, id),
              eq(crew_preset_member.player_id, caller.dreadcastId),
            ),
          )
          .returning({ id: crew_preset_member.crew_id }),
      );
    }),
});
