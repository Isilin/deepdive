import type { MigrationConnection } from '../migrate.js';

/** A dive being prepared by the test accounts, and the crew it came from. */
const TEST_DIVE_ID = '00000000-0000-4000-8000-0000000000d1';
const TEST_CREW_ID = '00000000-0000-4000-8000-0000000000c1';

const TEAM = [
  { playerId: '00003', roles: ['chef', 'offensif'] },
  { playerId: '00002', roles: ['operateur'] },
  { playerId: '00004', roles: ['eclaireur'] },
  { playerId: '00005', roles: ['soutien', 'defensif'] },
];

/** By name, in the shared catalogue (imported-programs/). */
const LOADOUT = [
  { playerId: '00003', program: 'Neon Edge', location: 'embarque' },
  { playerId: '00003', program: 'BLIP', location: 'embarque' },
  { playerId: '00003', program: 'Bronya', location: 'stocke' },
  { playerId: '00004', program: 'Raven', location: 'embarque' },
  { playerId: '00004', program: 'AION', location: 'embarque' },
  { playerId: '00005', program: 'BASTILLE', location: 'embarque' },
];

/** After the divers and the imported programs, which it uses. */
export const seedTestDive = async (
  connection: MigrationConnection,
): Promise<number> => {
  await connection.query('DELETE FROM public.dive WHERE id = $1', [
    TEST_DIVE_ID,
  ]);
  await connection.query(
    `INSERT INTO public.dive
       (id, name, scheduled_at, objective, briefing, created_by)
     VALUES ($1, 'Plongée d’essai', date_trunc('hour', now()) + interval '3 days',
       'Donnée de test : récupérer un fichier.',
       'Donnée de test. Entrée discrète, puis repli au premier signal.', '00003')`,
    [TEST_DIVE_ID],
  );
  await connection.query(
    `INSERT INTO public.crew_preset (id, owner_id, name)
     VALUES ($1, '00003', 'Équipe d’essai')`,
    [TEST_CREW_ID],
  );
  for (const [position, { playerId, roles }] of TEAM.entries()) {
    await connection.query(
      `INSERT INTO public.dive_member (dive_id, player_id, roles)
       VALUES ($1, $2, $3::text[])`,
      [TEST_DIVE_ID, playerId, roles],
    );
    await connection.query(
      `INSERT INTO public.crew_preset_member (crew_id, player_id, position, roles)
       VALUES ($1, $2, $3, $4::text[])`,
      [TEST_CREW_ID, playerId, position, roles],
    );
  }
  let loaded = 0;
  for (const { playerId, program, location } of LOADOUT) {
    const { rows } = await connection.query(
      `INSERT INTO public.dive_program (dive_id, player_id, program_id, location)
       SELECT $1, $2, id, $4 FROM public.program
       WHERE name = $3 AND import_key IS NOT NULL
       RETURNING program_id`,
      [TEST_DIVE_ID, playerId, program, location],
    );
    loaded += rows.length;
  }
  return loaded;
};
