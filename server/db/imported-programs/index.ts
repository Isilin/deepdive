import { randomUUID } from 'node:crypto';

import { FIRST_VERSION_LABEL } from '../../feature/program/program.rules.js';
import type { MigrationConnection } from '../migrate.js';
import { IMPORTED_PROGRAMS, type ImportedProgram } from './programs.js';

const insertProgram = async (
  connection: MigrationConnection,
  program: ImportedProgram,
): Promise<boolean> => {
  const id = randomUUID();
  const { rows } = await connection.query(
    `INSERT INTO public.program (id, name, type, visibility, import_key)
     VALUES ($1, $2, $3, 'libre', $4)
     ON CONFLICT (import_key) DO NOTHING
     RETURNING id`,
    [id, program.name, program.type, program.key],
  );
  if (rows.length === 0) {
    return false;
  }
  await connection.query(
    `INSERT INTO public.program_version
       (program_id, number, label, class, class_min, class_max,
        variable_cpu, scope, description, validated)
     VALUES ($1, 1, $2, $3, $4, $5, $6, $7, $8, $9)`,
    [
      id,
      program.version ?? FIRST_VERSION_LABEL,
      program.class,
      program.range?.[0] ?? null,
      program.range?.[1] ?? null,
      program.variableCpu ?? false,
      program.scope ?? null,
      program.description ?? '',
      program.validated,
    ],
  );
  for (const [position, name] of program.authors.entries()) {
    await connection.query(
      `INSERT INTO public.program_author (program_id, position, name)
       VALUES ($1, $2, $3)`,
      [id, position, name],
    );
  }
  return true;
};

/**
 * Pours the programs of the spreadsheet into the shared catalogue, their
 * authors as mere names until an admin links them to their account. Running
 * it again leaves the programs already there as they are. Returns how many
 * were added.
 */
export const importPrograms = async (
  connection: MigrationConnection,
): Promise<number> => {
  let added = 0;
  await connection.exec('BEGIN');
  try {
    for (const program of IMPORTED_PROGRAMS) {
      if (await insertProgram(connection, program)) {
        added += 1;
      }
    }
    await connection.exec('COMMIT');
  } catch (error) {
    await connection.exec('ROLLBACK');
    throw error;
  }
  return added;
};
