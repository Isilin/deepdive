import type { MigrationConnection } from '../migrate.js';
import { seedTestAccounts, TEST_ACCOUNTS } from './test-accounts.js';

export interface DevDataReport {
  readonly testAccounts: number;
}

/**
 * Development data (previews, local API, development database). Never in
 * production.
 */
export const seedDevData = async (
  connection: MigrationConnection,
): Promise<DevDataReport> => {
  await seedTestAccounts(connection);
  return { testAccounts: TEST_ACCOUNTS.length };
};
