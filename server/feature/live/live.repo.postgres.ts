import { and, asc, desc, eq, sql } from 'drizzle-orm';

import { withUser, type Caller, type Db, type Tx } from '../../db/client.js';
import { decodeRows, firstOrNull, single } from '../../db/rows.js';
import {
  dive,
  dive_event,
  dive_member,
  live_member,
  live_program,
  player,
} from '../../db/schema.js';
import {
  conflict,
  forbidden,
  notFound,
  unprocessable,
} from '../../platform/http-errors.js';
import {
  accessOf,
  decodeRoles,
  diveEnded,
  observersOf,
  requireManager,
  requireUsable,
  rolesOf,
  UNKNOWN_DIVE,
  UNKNOWN_MEMBER,
} from '../dive/dive.access.js';
import {
  byName,
  isOperator,
  phaseOf,
  START_HOURS_MAX,
} from '../dive/dive.rules.js';
import { diverCpu, diverStorage } from '../diver/diver.rules.js';
import type { LiveRepo } from './live.repo.js';
import { LiveDive } from './live.schema.js';

/** Lines of the journal sent to the live screen. */
export const EVENTS_SHOWN = 100;

const UNKNOWN_PROGRAM = 'Ce programme n’est pas dans la plongée.';

const decodeLive = decodeRows(LiveDive);

const revisionOf = async (tx: Tx, id: string) => {
  const row = firstOrNull(
    await tx
      .select({ revision: dive.revision })
      .from(dive)
      .where(eq(dive.id, id)),
  );
  if (!row) {
    throw notFound(UNKNOWN_DIVE);
  }
  return row.revision;
};

/** Always in the same place: a finger already on its way finds the program. */
const programsOf = async (tx: Tx, id: string) => {
  const rows = await tx
    .select({
      playerId: live_program.player_id,
      id: live_program.program_id,
      location: live_program.location,
      activeCpu: live_program.active_cpu,
      name: live_program.name,
      type: live_program.type,
      versionLabel: live_program.version_label,
      class: live_program.class,
      classMin: live_program.class_min,
      classMax: live_program.class_max,
      variableCpu: live_program.variable_cpu,
      scope: live_program.scope,
      validated: live_program.validated,
      readable: sql<boolean>`private.can_read_program(${live_program.program_id})`,
    })
    .from(live_program)
    .where(eq(live_program.dive_id, id))
    .orderBy(asc(live_program.program_id));
  const byPlayer = new Map<string, unknown[]>();
  for (const { playerId, ...program } of byName(rows)) {
    byPlayer.set(playerId, [...(byPlayer.get(playerId) ?? []), program]);
  }
  return byPlayer;
};

const membersOf = async (tx: Tx, id: string) => {
  const rows = await tx
    .select({
      dreadcastId: live_member.player_id,
      name: player.name,
      persona: sql<string | null>`known.persona`,
      avatarUrl: sql<string | null>`known.avatar_url`,
      pv: live_member.pv,
      naturalUba: live_member.natural_uba,
      equipmentUba: live_member.equipment_uba,
      roles: dive_member.roles,
    })
    .from(live_member)
    .innerJoin(
      dive_member,
      and(
        eq(dive_member.dive_id, live_member.dive_id),
        eq(dive_member.player_id, live_member.player_id),
      ),
    )
    .innerJoin(player, eq(player.dreadcast_id, live_member.player_id))
    .leftJoin(
      sql`private.live_personas(${id}::uuid) AS known`,
      sql`known.player_id = ${live_member.player_id}`,
    )
    .where(eq(live_member.dive_id, id))
    .orderBy(asc(dive_member.arrival));
  const programs = await programsOf(tx, id);
  return rows.map(({ naturalUba, equipmentUba, ...member }) => ({
    ...member,
    storage:
      naturalUba === null || equipmentUba === null
        ? null
        : diverStorage({ naturalUba, equipmentUba }),
    cpu: naturalUba === null ? null : diverCpu({ naturalUba }),
    programs: isOperator(decodeRoles(member.roles))
      ? []
      : (programs.get(member.dreadcastId) ?? []),
  }));
};

const getLive = async (tx: Tx, caller: Caller, id: string) => {
  const access = await accessOf(tx, caller, id);
  const row = firstOrNull(
    await tx
      .select({
        id: dive.id,
        name: dive.name,
        objective: dive.objective,
        briefing: dive.briefing,
        revision: dive.revision,
        startedAt: dive.started_at,
        endedAt: dive.ended_at,
        isShared: sql<boolean>`${dive.share_token} IS NOT NULL`,
      })
      .from(dive)
      .where(eq(dive.id, id)),
  );
  if (!row || phaseOf(row) !== 'live') {
    return null;
  }
  const events = await tx
    .select({
      id: dive_event.id,
      at: dive_event.at,
      kind: dive_event.kind,
      actorId: dive_event.actor_id,
      actorName: dive_event.actor_name,
      memberId: dive_event.member_id,
      memberName: dive_event.member_name,
      programName: dive_event.program_name,
      otherProgramName: dive_event.other_program_name,
      value: dive_event.value,
      roles: dive_event.roles,
    })
    .from(dive_event)
    .where(eq(dive_event.dive_id, id))
    .orderBy(desc(dive_event.id))
    .limit(EVENTS_SHOWN);
  return decodeLive({
    ...row,
    now: new Date().toISOString(),
    access,
    members: await membersOf(tx, id),
    observers: await observersOf(tx, id),
    events,
  });
};

/** Each action waits for the one before it. */
const lockLive = async (tx: Tx, id: string) => {
  const { rows } = await tx.execute(
    sql`SELECT private.lock_live(${id}::uuid) AS live`,
  );
  if (!rows[0]?.live) {
    throw conflict('Cette plongée n’est pas en cours.', 'DIVE_NOT_STARTED');
  }
};

const OPERATOR_SWAPS = 'Seul l’opérateur échange des programmes en plongée.';
const OPERATOR_LOADS =
  'En plongée, seul l’opérateur change le contenu de l’implant.';

/**
 * Waits for its turn, then checks that the caller acts for this diver.
 * `operatorOnly` says why the diver alone may not.
 */
const requireTurn = async (
  tx: Tx,
  caller: Caller,
  id: string,
  dreadcastId: string,
  operatorOnly?: string,
) => {
  const access = await accessOf(tx, caller, id);
  if (operatorOnly !== undefined && !access.loadAll) {
    throw forbidden(operatorOnly);
  }
  if (dreadcastId !== caller.dreadcastId && !access.loadAll) {
    throw forbidden('Seuls le plongeur et l’opérateur agissent ici.');
  }
  await lockLive(tx, id);
  const roles = await rolesOf(tx, id, dreadcastId);
  if (!roles) {
    throw notFound(UNKNOWN_MEMBER);
  }
  if (isOperator(roles)) {
    throw unprocessable('L’opérateur reste hors de la Matrice.');
  }
  return access;
};

const programWhere = (id: string, dreadcastId: string, programId: string) =>
  and(
    eq(live_program.dive_id, id),
    eq(live_program.player_id, dreadcastId),
    eq(live_program.program_id, programId),
  );

const findProgram = async (
  tx: Tx,
  id: string,
  dreadcastId: string,
  programId: string,
) => {
  return firstOrNull(
    await tx
      .select({
        location: live_program.location,
        activeCpu: live_program.active_cpu,
        class: live_program.class,
        variableCpu: live_program.variable_cpu,
      })
      .from(live_program)
      .where(programWhere(id, dreadcastId, programId)),
  );
};

const requireProgram = async (...where: Parameters<typeof findProgram>) => {
  const program = await findProgram(...where);
  if (!program) {
    throw notFound(UNKNOWN_PROGRAM);
  }
  return program;
};

export const makeLiveRepo = (db: Db, caller: Caller): LiveRepo => ({
  get: (id, since) =>
    withUser(db, caller, async (tx) =>
      since !== undefined && (await revisionOf(tx, id)) === since
        ? 'unchanged'
        : getLive(tx, caller, id),
    ),

  start: (id) =>
    withUser(db, caller, async (tx) => {
      if ((await requireManager(tx, caller, id)) === 'ended') {
        throw diveEnded();
      }
      const team = await tx
        .select({ id: dive_member.player_id })
        .from(dive_member)
        .where(eq(dive_member.dive_id, id))
        .limit(1);
      if (team.length === 0) {
        throw unprocessable('Ajoutez au moins un plongeur avant de lancer.');
      }
      await tx.execute(sql`SELECT private.start_dive(${id}::uuid)`);
      return getLive(tx, caller, id);
    }),

  setStart: (id, startedAt) =>
    withUser(db, caller, async (tx) => {
      await requireManager(tx, caller, id);
      await lockLive(tx, id);
      const age = Date.now() - Date.parse(startedAt);
      if (age < 0) {
        throw unprocessable('La plongée n’a pas pu commencer dans le futur.');
      }
      if (age > START_HOURS_MAX * 3_600_000) {
        throw unprocessable(
          `Le début ne peut pas remonter à plus de ${START_HOURS_MAX} heures.`,
        );
      }
      await tx.execute(
        sql`SELECT private.set_dive_start(${id}::uuid, ${startedAt}::timestamptz)`,
      );
      return getLive(tx, caller, id);
    }),

  reset: (id) =>
    withUser(db, caller, async (tx) => {
      if ((await requireManager(tx, caller, id)) === 'ended') {
        throw diveEnded();
      }
      await tx.execute(sql`SELECT private.reset_dive(${id}::uuid)`);
    }),

  setPv: (id, dreadcastId, pv) =>
    withUser(db, caller, async (tx) => {
      await requireTurn(tx, caller, id, dreadcastId);
      const diver = and(
        eq(live_member.dive_id, id),
        eq(live_member.player_id, dreadcastId),
      );
      const { before } = single(
        await tx
          .select({ before: live_member.pv })
          .from(live_member)
          .where(diver),
      );
      if (before !== pv) {
        await tx.update(live_member).set({ pv }).where(diver);
        await tx.execute(
          sql`SELECT private.log_live(${id}::uuid, ${pv < before ? 'blessure' : 'soin'}, ${dreadcastId}, amount => ${pv}::integer)`,
        );
      }
      return getLive(tx, caller, id);
    }),

  activate: (id, dreadcastId, programId, cpu) =>
    withUser(db, caller, async (tx) => {
      await requireTurn(tx, caller, id, dreadcastId);
      const program = await requireProgram(tx, id, dreadcastId, programId);
      if (program.location === 'stocke' && cpu !== null) {
        throw conflict(
          'Ce programme est stocké : l’opérateur doit d’abord l’embarquer.',
          'PROGRAM_STORED',
        );
      }
      if (cpu !== null && !program.variableCpu && cpu !== program.class) {
        throw unprocessable('Le CPU de ce programme est fixe.');
      }
      if (program.activeCpu !== cpu) {
        await tx
          .update(live_program)
          .set({ active_cpu: cpu })
          .where(programWhere(id, dreadcastId, programId));
        // The CPU is only worth telling when it was chosen.
        const amount = program.variableCpu ? cpu : null;
        await tx.execute(
          sql`SELECT private.log_live(${id}::uuid, ${cpu === null ? 'coupe' : 'active'}, ${dreadcastId}, ${programId}::uuid, amount => ${amount}::integer)`,
        );
      }
      return getLive(tx, caller, id);
    }),

  swap: (id, dreadcastId, entering, leaving) =>
    withUser(db, caller, async (tx) => {
      await requireTurn(tx, caller, id, dreadcastId, OPERATOR_SWAPS);
      const target = await requireProgram(tx, id, dreadcastId, entering);
      if (leaving !== null) {
        const other = await requireProgram(tx, id, dreadcastId, leaving);
        if (target.location === 'stocke' && other.location === 'stocke') {
          throw conflict(
            'Le programme à remplacer n’est plus dans l’implant.',
            'PROGRAM_STORED',
          );
        }
      }
      await tx.execute(
        sql`SELECT private.swap_program(${id}::uuid, ${dreadcastId}, ${entering}::uuid, ${leaving}::uuid)`,
      );
      return getLive(tx, caller, id);
    }),

  load: (id, dreadcastId, programId, location) =>
    withUser(db, caller, async (tx) => {
      await requireTurn(
        tx,
        caller,
        id,
        dreadcastId,
        location === 'embarque' ? OPERATOR_LOADS : undefined,
      );
      const loaded = await findProgram(tx, id, dreadcastId, programId);
      if (loaded && loaded.location !== location) {
        throw conflict(
          'Ce programme est déjà dans la plongée : l’opérateur peut l’échanger.',
          'PROGRAM_LOADED',
        );
      }
      if (!loaded) {
        await requireUsable(tx, dreadcastId, programId);
        await tx.execute(
          sql`SELECT private.load_live(${id}::uuid, ${dreadcastId}, ${programId}::uuid, ${location})`,
        );
      }
      return getLive(tx, caller, id);
    }),

  unload: (id, dreadcastId, programId) =>
    withUser(db, caller, async (tx) => {
      const access = await requireTurn(tx, caller, id, dreadcastId);
      const loaded = await findProgram(tx, id, dreadcastId, programId);
      if (loaded?.location === 'embarque' && !access.loadAll) {
        throw forbidden(OPERATOR_LOADS);
      }
      if (loaded) {
        await tx.execute(
          sql`SELECT private.unload_live(${id}::uuid, ${dreadcastId}, ${programId}::uuid)`,
        );
      }
      return getLive(tx, caller, id);
    }),
});
