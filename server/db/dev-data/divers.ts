import type { DiveRole } from '../../feature/diver/diver.rules.js';
import type { MigrationConnection } from '../migrate.js';

interface TestDiver {
  readonly playerId: string;
  readonly persona: string;
  readonly specialties: ReadonlyArray<DiveRole>;
  readonly naturalUba: number;
  readonly equipmentUba: number;
}

/** Sheets of the test accounts; "Nouveau test" has none. */
const TEST_DIVERS: ReadonlyArray<TestDiver> = [
  {
    playerId: '00002',
    persona: 'v4r',
    specialties: ['operateur'],
    naturalUba: 120,
    equipmentUba: 0,
  },
  {
    playerId: '00003',
    persona: 'Abysse',
    specialties: ['chef', 'offensif'],
    naturalUba: 262,
    equipmentUba: 95,
  },
  {
    playerId: '00004',
    persona: 'Lucarne',
    specialties: ['eclaireur', 'mobilite'],
    naturalUba: 190,
    equipmentUba: 60,
  },
  {
    playerId: '00005',
    persona: 'Contrepoids',
    specialties: ['soutien', 'defensif'],
    naturalUba: 230,
    equipmentUba: 45,
  },
];

/** A personal program of "Chef test", given to "Éclaireur test". */
const TEST_PROGRAM_ID = '00000000-0000-4000-8000-0000000000a1';

export const seedTestDivers = async (
  connection: MigrationConnection,
): Promise<number> => {
  for (const diver of TEST_DIVERS) {
    await connection.query(
      `INSERT INTO public.diver
         (player_id, persona, specialties, natural_uba, equipment_uba)
       VALUES ($1, $2, $3::text[], $4, $5)`,
      [
        diver.playerId,
        diver.persona,
        diver.specialties,
        diver.naturalUba,
        diver.equipmentUba,
      ],
    );
  }
  await connection.query('DELETE FROM public.program WHERE id = $1', [
    TEST_PROGRAM_ID,
  ]);
  await connection.query(
    `INSERT INTO public.program (id, name, type, created_by)
     VALUES ($1, 'Programme d’essai', 'Utilitaire', '00003')`,
    [TEST_PROGRAM_ID],
  );
  await connection.query(
    `INSERT INTO public.program_version
       (program_id, number, label, class, scope, description, changes, validated)
     VALUES
       ($1, 1, 'V1', 1, 'soi', 'Donnée de test, première version.', '', true),
       ($1, 2, 'V2', 2, 'groupe', 'Donnée de test, version courante.',
        'S’étend au groupe, une classe de plus.', false)`,
    [TEST_PROGRAM_ID],
  );
  await connection.query(
    `INSERT INTO public.program_author (program_id, position, name, player_id)
     VALUES ($1, 0, 'Chef test', '00003')`,
    [TEST_PROGRAM_ID],
  );
  await connection.query(
    `INSERT INTO public.program_grant (program_id, player_id)
     VALUES ($1, '00004')`,
    [TEST_PROGRAM_ID],
  );
  return TEST_DIVERS.length;
};
