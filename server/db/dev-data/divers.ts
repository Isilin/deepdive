import type { ProfileRole } from '../../feature/diver/diver.rules.js';
import type { MigrationConnection } from '../migrate.js';

interface TestDiver {
  readonly playerId: string;
  readonly persona: string;
  readonly naturalUba: number;
  /** The favorite first. */
  readonly profiles: ReadonlyArray<{
    readonly name: string;
    readonly role: ProfileRole;
    readonly equipmentUba: number;
  }>;
}

/** Sheets of the test accounts; "Nouveau test" has none. */
const TEST_DIVERS: ReadonlyArray<TestDiver> = [
  {
    playerId: '00002',
    persona: 'v4r',
    naturalUba: 120,
    profiles: [{ name: 'Console', role: 'operateur', equipmentUba: 0 }],
  },
  {
    playerId: '00003',
    persona: 'Abysse',
    naturalUba: 262,
    profiles: [{ name: 'Assaut', role: 'offensif', equipmentUba: 95 }],
  },
  {
    playerId: '00004',
    persona: 'Lucarne',
    naturalUba: 190,
    profiles: [
      { name: 'Reconnaissance', role: 'eclaireur', equipmentUba: 60 },
      { name: 'Repli', role: 'mobilite', equipmentUba: 110 },
    ],
  },
  {
    playerId: '00005',
    persona: 'Contrepoids',
    naturalUba: 230,
    profiles: [{ name: 'Appui', role: 'soutien', equipmentUba: 45 }],
  },
];

/** A personal program of "Chef test", given to "Éclaireur test". */
const TEST_PROGRAM_ID = '00000000-0000-4000-8000-0000000000a1';

export const seedTestDivers = async (
  connection: MigrationConnection,
): Promise<number> => {
  for (const diver of TEST_DIVERS) {
    await connection.query(
      `INSERT INTO public.diver (player_id, persona, natural_uba)
       VALUES ($1, $2, $3)`,
      [diver.playerId, diver.persona, diver.naturalUba],
    );
    for (const [index, profile] of diver.profiles.entries()) {
      await connection.query(
        `INSERT INTO public.diver_profile
           (player_id, name, role, equipment_uba, favorite, created_at)
         VALUES ($1, $2, $3, $4, $5, now() + make_interval(secs => $6))`,
        [
          diver.playerId,
          profile.name,
          profile.role,
          profile.equipmentUba,
          index === 0,
          index,
        ],
      );
    }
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
