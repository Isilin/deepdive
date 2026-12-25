import { fileURLToPath } from 'node:url';
import pg from 'pg';

import { readDatabaseConfig } from '../platform/config.js';
import { setupPreviewDatabase } from './preview.js';
import { assertDisposableDatabase, resetDatabase } from './reset.js';

const dir = (path: string) => fileURLToPath(new URL(path, import.meta.url));

/**
 * Wipes a Neon database and builds it again (preview.ts): the preview build
 * (preview-setup.ts) and `pnpm db:reset` (reset-dev.ts). Refuses any other
 * host before connecting.
 */
export const rebuildNeonDatabase = async (
  rawUrl: string,
  log: (message: string) => void,
): Promise<void> => {
  const { url } = readDatabaseConfig({ DATABASE_URL: rawUrl });
  assertDisposableDatabase(url);

  const client = new pg.Client({
    connectionString: url,
    connectionTimeoutMillis: 10_000,
  });
  await client.connect();
  try {
    const report = await setupPreviewDatabase(
      {
        query: (text, params) => client.query(text, params as Array<unknown>),
        exec: (text) => client.query(text),
      },
      {
        migrationsDir: dir('./migrations'),
        reset: (connection) => resetDatabase(connection, url),
      },
    );
    log('database reset');
    log(`migrations applied: ${report.applied.length}`);
    const { testAccounts, divers, importedPrograms, loadedPrograms } =
      report.devData;
    log(`test accounts: ${testAccounts}, divers: ${divers}`);
    log(`programs imported: ${importedPrograms}`);
    log(`programs loaded in the test dive: ${loadedPrograms}`);
  } finally {
    await client.end();
  }
};
