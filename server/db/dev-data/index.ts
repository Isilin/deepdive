import { importPrograms } from '../imported-programs/index.js';
import type { MigrationConnection } from '../migrate.js';
import { seedTestDivers } from './divers.js';
import { seedTestAccounts, TEST_ACCOUNTS } from './test-accounts.js';

export interface DevDataReport {
  readonly testAccounts: number;
  readonly divers: number;
  readonly importedPrograms: number;
}

/**
 * Development data (previews, local API, development database). Never in
 * production.
 */
export const seedDevData = async (
  connection: MigrationConnection,
): Promise<DevDataReport> => {
  await seedTestAccounts(connection);
  return {
    testAccounts: TEST_ACCOUNTS.length,
    divers: await seedTestDivers(connection),
    importedPrograms: await importPrograms(connection),
  };
};
