import type { MigrationConnection } from '../migrate.js';

/** A dive being prepared by the test accounts, and the crew it came from. */
const TEST_DIVE_ID = '00000000-0000-4000-8000-0000000000d1';
/** One that is over, to read again. */
const ENDED_DIVE_ID = '00000000-0000-4000-8000-0000000000d2';
const TEST_CREW_ID = '00000000-0000-4000-8000-0000000000c1';

const TEAM = [
  { playerId: '00003', roles: ['chef', 'offensif'] },
  { playerId: '00002', roles: ['operateur'] },
  { playerId: '00004', roles: ['eclaireur'] },
  { playerId: '00005', roles: ['soutien'] },
];

/** What their favorite profile takes along, from the shared catalogue. */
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
  let loaded = 0;
  for (const { playerId, program, location } of LOADOUT) {
    const { rows } = await connection.query(
      `INSERT INTO public.diver_profile_program (profile_id, program_id, location)
       SELECT d.id, p.id, $3
       FROM public.diver_profile d, public.program p
       WHERE d.player_id = $1 AND d.favorite
         AND p.name = $2 AND p.import_key IS NOT NULL
       RETURNING program_id`,
      [playerId, program, location],
    );
    loaded += rows.length;
  }
  // Each member then comes with their profile.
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
      `INSERT INTO public.crew_preset_member (crew_id, player_id, position, roles, status)
       VALUES ($1, $2, $3, $4::text[], 'accepted')`,
      [TEST_CREW_ID, playerId, position, roles],
    );
  }
  await seedEndedDive(connection);
  return loaded;
};

/** Minutes after the start, and what the journal keeps of it. */
const JOURNAL = [
  { at: 0, kind: 'debut', actor: '00003' },
  { at: 2, kind: 'active', actor: '00004', member: '00004', program: 'Raven' },
  { at: 6, kind: 'blessure', actor: '00003', member: '00003', value: 2 },
  { at: 7, kind: 'active', actor: '00003', member: '00003', program: 'BLIP' },
  { at: 11, kind: 'blessure', actor: '00002', member: '00003', value: 1 },
  {
    at: 13,
    kind: 'echange',
    actor: '00002',
    member: '00003',
    program: 'Bronya',
    other: 'BLIP',
  },
  { at: 19, kind: 'soin', actor: '00003', member: '00003', value: 2 },
  { at: 24, kind: 'coupe', actor: '00004', member: '00004', program: 'Raven' },
  { at: 27, kind: 'fin', actor: '00003' },
];

const seedEndedDive = async (connection: MigrationConnection) => {
  await connection.query('DELETE FROM public.dive WHERE id = $1', [
    ENDED_DIVE_ID,
  ]);
  await connection.query(
    `WITH start AS (
       SELECT date_trunc('hour', now()) - interval '2 days' AS at
     )
     INSERT INTO public.dive
       (id, name, scheduled_at, objective, briefing, created_by,
        started_at, ended_at, outcome, report)
     SELECT $1, 'Plongée d’essai terminée', at,
       'Donnée de test : ouvrir un nœud.', 'Donnée de test.', '00003',
       at, at + interval '27 minutes', 'reussite',
       'Donnée de test. Nœud ouvert, repli sans perte.'
     FROM start`,
    [ENDED_DIVE_ID],
  );
  for (const { playerId, roles } of TEAM) {
    await connection.query(
      `INSERT INTO public.dive_member (dive_id, player_id, roles)
       VALUES ($1, $2, $3::text[])`,
      [ENDED_DIVE_ID, playerId, roles],
    );
  }
  await connection.query(
    `INSERT INTO public.live_member (dive_id, player_id, name, pv)
     SELECT m.dive_id, p.dreadcast_id, coalesce(d.persona, p.name),
       CASE p.dreadcast_id WHEN '00003' THEN 2 ELSE 3 END
     FROM public.dive_member m
     JOIN public.player p ON p.dreadcast_id = m.player_id
     LEFT JOIN public.diver d ON d.player_id = p.dreadcast_id
     WHERE m.dive_id = $1`,
    [ENDED_DIVE_ID],
  );
  for (const { at, kind, actor, member, program, other, value } of JOURNAL) {
    await connection.query(
      `INSERT INTO public.dive_event
         (dive_id, at, kind, actor_id, actor_name, member_id, member_name,
          program_name, other_program_name, value)
       SELECT d.id, d.started_at + make_interval(mins => $2), $3,
         a.dreadcast_id, a.name, m.dreadcast_id, m.name, $6, $7, $8
       FROM public.dive d
       JOIN public.player a ON a.dreadcast_id = $4
       LEFT JOIN public.player m ON m.dreadcast_id = $5
       WHERE d.id = $1`,
      [
        ENDED_DIVE_ID,
        at,
        kind,
        actor,
        member ?? null,
        program ?? null,
        other ?? null,
        value ?? null,
      ],
    );
  }
};
