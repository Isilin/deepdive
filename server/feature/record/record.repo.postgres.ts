import { sql } from 'drizzle-orm';

import { withAnon, withUser, type Db } from '../../db/client.js';
import { decodeRows } from '../../db/rows.js';
import { notFound } from '../../platform/http-errors.js';
import type { RecordRepo } from './record.repo.js';
import { DiveRecord } from './record.schema.js';

const decodeRecord = decodeRows(DiveRecord);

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
  byLink: (token) =>
    withAnon(db, async (tx) => {
      const { rows } = await tx.execute(
        sql`SELECT private.shared_record(${token}) AS record`,
      );
      return recordIn(rows);
    }),
});
