import { and, asc, eq, sql, type SQL } from 'drizzle-orm';
import { z } from 'zod';

import { withUser, type Caller, type Db, type Tx } from '../../db/client.js';
import { decodeRows } from '../../db/rows.js';
import { player, trusted_player } from '../../db/schema.js';
import { conflict, unprocessable } from '../../platform/http-errors.js';
import { readCrews } from '../crew/crew.repo.postgres.js';
import type { InvitationRepo } from './invitation.repo.js';
import { DiveInvitation } from './invitation.schema.js';

const decodeDives = decodeRows(z.array(DiveInvitation));

const readTrusted = (tx: Tx) =>
  tx
    .select({ dreadcastId: player.dreadcast_id, name: player.name })
    .from(trusted_player)
    .innerJoin(player, eq(player.dreadcast_id, trusted_player.trusted_id))
    .orderBy(asc(sql`lower(${player.name})`));

export const makeInvitationRepo = (db: Db, caller: Caller): InvitationRepo => {
  /** The database says whether the invitation still held. */
  const answer = (call: SQL) =>
    withUser(db, caller, async (tx) => {
      const { rows } = await tx.execute(sql`SELECT ${call} AS answered`);
      if (!rows[0]?.answered) {
        throw conflict(
          'Cette invitation n’est plus valable.',
          'INVITATION_CLOSED',
        );
      }
    });

  return {
    list: () =>
      withUser(db, caller, async (tx) => {
        const { rows } = await tx.execute(sql`
          SELECT id, name, scheduled_at AS "scheduledAt",
            started_at AS "startedAt", objective, invited_by AS "invitedBy",
            roles, members, observer AS "isObserver"
          FROM private.dive_invitations()
        `);
        const crews = await readCrews(tx, caller);
        return {
          dives: decodeDives(rows),
          crews: crews.filter(({ own }) => own === 'pending'),
        };
      }),

    answerDive: (id, accepts) =>
      answer(sql`private.answer_dive(${id}::uuid, ${accepts}::boolean)`),

    answerCrew: (id, accepts) =>
      answer(sql`private.answer_crew(${id}::uuid, ${accepts}::boolean)`),

    trusted: () => withUser(db, caller, readTrusted),

    trust: (dreadcastId) =>
      withUser(db, caller, async (tx) => {
        const known = await tx
          .select({ id: player.dreadcast_id })
          .from(player)
          .where(eq(player.dreadcast_id, dreadcastId));
        if (known.length === 0 || dreadcastId === caller.dreadcastId) {
          throw unprocessable('Ce joueur ne peut pas être ajouté à la liste.');
        }
        await tx
          .insert(trusted_player)
          .values({ player_id: caller.dreadcastId, trusted_id: dreadcastId })
          .onConflictDoNothing();
        return readTrusted(tx);
      }),

    distrust: (dreadcastId) =>
      withUser(db, caller, async (tx) => {
        await tx
          .delete(trusted_player)
          .where(
            and(
              eq(trusted_player.player_id, caller.dreadcastId),
              eq(trusted_player.trusted_id, dreadcastId),
            ),
          );
        return readTrusted(tx);
      }),
  };
};
