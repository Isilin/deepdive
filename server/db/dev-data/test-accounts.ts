import type { MigrationConnection } from '../migrate.js';

/**
 * Test accounts of the previews and of the local API: one per place a
 * player can hold around a dive. Their ids (0000x) are below any Dreadcast
 * character's. Never in production: only the preview build (preview.ts) and
 * the local API (local-pglite.ts) seed them.
 */
export interface TestAccount {
  readonly dreadcastId: string;
  readonly name: string;
  readonly role: 'admin' | 'user';
  /** What the account stands for, shown by the account switcher. */
  readonly description: string;
}

export const TEST_ADMIN_ID = '00001';

export const TEST_ACCOUNTS: ReadonlyArray<TestAccount> = [
  {
    dreadcastId: TEST_ADMIN_ID,
    name: 'Admin test',
    role: 'admin',
    description: 'Administre le catalogue libre',
  },
  {
    dreadcastId: '00002',
    name: 'Opérateur test',
    role: 'user',
    description: 'Hors Matrice, conduit le direct',
  },
  {
    dreadcastId: '00003',
    name: 'Chef test',
    role: 'user',
    description: 'Chef de plongée',
  },
  {
    dreadcastId: '00004',
    name: 'Éclaireur test',
    role: 'user',
    description: 'Plongeur de l’équipe',
  },
  {
    dreadcastId: '00005',
    name: 'Soutien test',
    role: 'user',
    description: 'Plongeur de l’équipe',
  },
  {
    dreadcastId: '00006',
    name: 'Nouveau test',
    role: 'user',
    description: 'Première connexion, rien de rempli',
  },
];

export const TEST_ACCOUNT_IDS = TEST_ACCOUNTS.map(
  (account) => account.dreadcastId,
);

export const isTestAccountId = (dreadcastId: string): boolean =>
  TEST_ACCOUNT_IDS.includes(dreadcastId);

/**
 * Puts the test accounts back as described above: they and everything they
 * own (sessions included) are deleted then created again.
 */
export const seedTestAccounts = async (
  connection: MigrationConnection,
): Promise<void> => {
  await connection.exec('BEGIN');
  try {
    await connection.query(
      'DELETE FROM public.player WHERE dreadcast_id = ANY($1::text[])',
      [TEST_ACCOUNT_IDS],
    );
    for (const { dreadcastId, name, role } of TEST_ACCOUNTS) {
      await connection.query(
        'INSERT INTO public.player (dreadcast_id, name, role) VALUES ($1, $2, $3)',
        [dreadcastId, name, role],
      );
    }
    await connection.exec('COMMIT');
  } catch (error) {
    await connection.exec('ROLLBACK');
    throw error;
  }
};
