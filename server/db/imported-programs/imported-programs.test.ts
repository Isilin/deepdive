import { afterEach, beforeEach, describe, expect, it } from 'vite-plus/test';

import { makeProgramRepo } from '../../feature/program/program.repo.postgres.js';
import {
  createPlayer,
  makeTestDb,
  pgliteConnection,
  type TestDb,
} from '../testing/test-db.js';
import { importPrograms } from './index.js';
import { IMPORTED_PROGRAMS } from './programs.js';

let testDb: TestDb;

beforeEach(async () => {
  testDb = await makeTestDb();
}, 60_000);

afterEach(() => testDb.close());

describe('importPrograms', () => {
  it('pours the 59 programs of the spreadsheet, once', async () => {
    const connection = pgliteConnection(testDb.admin);
    expect(await importPrograms(connection)).toBe(59);
    expect(await importPrograms(connection)).toBe(0);

    const player = await createPlayer(testDb, '10001');
    const programs = await makeProgramRepo(testDb.db, {
      dreadcastId: player,
      role: 'user',
    }).list();
    expect(programs).toHaveLength(59);
    const find = (name: string, versionLabel = 'V1') =>
      programs.find(
        (program) =>
          program.name === name && program.versionLabel === versionLabel,
      );

    expect(find('WHOOSH !')).toMatchObject({
      class: 2,
      classMin: 1,
      classMax: 3,
      variableCpu: true,
    });
    expect(find('TRAUMA_DUMP')).toMatchObject({ type: 'Ripper', class: 3 });
    expect(find('Voile (de groupe)', 'V2')).toMatchObject({
      type: 'Cloak',
      scope: 'groupe',
    });
    expect(find('NEON EDGE', 'V2')?.authors.map(({ name }) => name)).toEqual([
      'Ollivia Astra',
      'Pilz Astra',
    ]);
    expect(find('Sonde')?.description).toBe('');
    expect(programs.filter(({ variableCpu }) => variableCpu)).toHaveLength(1);
  }, 60_000);

  it('knows each program by one key', () => {
    const keys = IMPORTED_PROGRAMS.map(({ key }) => key);
    expect(new Set(keys).size).toBe(keys.length);
  });
});
