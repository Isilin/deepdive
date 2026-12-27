import { sql } from 'drizzle-orm';
import { z } from 'zod';

import { withAnon, withUser, type Db } from '../../db/client.js';
import { decodeRows } from '../../db/rows.js';
import { notFound } from '../../platform/http-errors.js';
import { byName } from '../dive/dive.rules.js';
import { diverCpu, diverStorage } from '../diver/diver.rules.js';
import { EVENTS_SHOWN } from '../live/live.repo.postgres.js';
import type { RecordRepo } from './record.repo.js';
import { DiveRecord, SharedDive, SharedLive } from './record.schema.js';

const decodeRecord = decodeRows(DiveRecord);

/** As private.shared_dive tells it: the UBA stay here. */
const decodeShared = decodeRows(
  z.union([
    z.object({ unchanged: z.literal(true) }),
    SharedDive.extend({
      live: SharedLive.omit({ now: true, members: true })
        .extend({
          members: z.array(
            SharedLive.shape.members.element
              .omit({ storage: true, cpu: true })
              .extend({
                naturalUba: z.number().nullable(),
                equipmentUba: z.number().nullable(),
              }),
          ),
        })
        .nullable(),
    }),
  ]),
);

/** The functions answer null to whoever may not read. */
const recordIn = (rows: ReadonlyArray<Record<string, unknown>>) => {
  const record = rows[0]?.record;
  if (!record) {
    throw notFound('Compte rendu introuvable.');
  }
  return decodeRecord(record);
};

export const makeRecordRepo = (db: Db): RecordRepo => ({
  ofTeam: (caller, id) =>
    withUser(db, caller, async (tx) => {
      const { rows } = await tx.execute(
        sql`SELECT private.team_record(${id}::uuid) AS record`,
      );
      return recordIn(rows);
    }),
  byLink: (token, since) =>
    withAnon(db, async (tx) => {
      const { rows } = await tx.execute(
        sql`SELECT private.shared_dive(${token}, ${EVENTS_SHOWN}::integer, ${since ?? null}::integer) AS shared`,
      );
      if (!rows[0]?.shared) {
        throw notFound('Ce lien ne mène plus à rien.');
      }
      const shared = decodeShared(rows[0].shared);
      if ('unchanged' in shared) {
        return 'unchanged';
      }
      const { live } = shared;
      return {
        ...shared,
        live: live && {
          ...live,
          now: new Date().toISOString(),
          members: live.members.map(
            ({ naturalUba, equipmentUba, programs, ...member }) => ({
              ...member,
              storage:
                naturalUba === null || equipmentUba === null
                  ? null
                  : diverStorage({ naturalUba, equipmentUba }),
              cpu: naturalUba === null ? null : diverCpu({ naturalUba }),
              programs: byName(programs),
            }),
          ),
        },
      };
    }),
});
