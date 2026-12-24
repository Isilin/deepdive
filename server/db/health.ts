import { sql } from 'drizzle-orm';

import { withAnon, type Db } from './client.js';

/**
 * Throws when the database is unreachable or not migrated: the query runs as
 * a visitor and calls a function of the first migration.
 */
export const checkDatabase = async (db: Db): Promise<void> => {
  await withAnon(db, (tx) => tx.execute(sql`select private.is_admin()`));
};
