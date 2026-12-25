import { and, asc, eq, isNull, sql } from 'drizzle-orm';
import { randomBytes, randomUUID } from 'node:crypto';
import { z } from 'zod';

import { withUser, type Caller, type Db, type Tx } from '../../db/client.js';
import { decodeRows, firstOrNull } from '../../db/rows.js';
import {
  crew_preset_member,
  dive,
  dive_member,
  dive_program,
  diver,
  player,
  program,
} from '../../db/schema.js';
import {
  conflict,
  forbidden,
  notFound,
  unprocessable,
} from '../../platform/http-errors.js';
import type { DiveRole } from '../diver/diver.rules.js';
import {
  accessOf,
  decodeRoles,
  diveEnded,
  requireEnded,
  requireManager,
  phaseFor,
  requirePreparation,
  requireUsable,
  rolesOf,
  UNKNOWN_DIVE,
  UNKNOWN_MEMBER,
} from './dive.access.js';
import type { DiveRepo } from './dive.repo.js';
import {
  byName,
  defaultRoles,
  isOperator,
  type DivePhase,
} from './dive.rules.js';
import { DiveDetail, DiveProgram, DiveSummary } from './dive.schema.js';

const decodeSummaries = decodeRows(z.array(DiveSummary));
const decodeDetail = decodeRows(DiveDetail);
const decodeLoaded = decodeRows(
  z.array(DiveProgram.extend({ playerId: z.string() })),
);

/** The team no longer changes once the dive is closed. */
const requireOpen = (phase: DivePhase) => {
  if (phase === 'ended') {
    throw diveEnded();
  }
};

/** The diver themself, or the operator; 404 when they are not in the team. */
const requireLoader = async (
  tx: Tx,
  caller: Caller,
  id: string,
  dreadcastId: string,
) => {
  const access = await accessOf(tx, caller, id);
  if (dreadcastId !== caller.dreadcastId && !access.loadAll) {
    throw forbidden(
      'Seuls le plongeur et l’opérateur choisissent ce chargement.',
    );
  }
  const roles = await rolesOf(tx, id, dreadcastId);
  if (!roles) {
    throw notFound(UNKNOWN_MEMBER);
  }
  if (isOperator(roles)) {
    throw unprocessable(
      'L’opérateur reste hors de la Matrice : il n’embarque aucun programme.',
    );
  }
};

const loadedPrograms = async (tx: Tx, id: string) => {
  const { rows } = await tx.execute(sql`
    SELECT player_id AS "playerId", id, location, name, type,
      version_label AS "versionLabel", class, class_min AS "classMin",
      class_max AS "classMax", variable_cpu AS "variableCpu", scope,
      validated, usable, readable
    FROM private.dive_programs(${id}::uuid)
  `);
  const byPlayer = new Map<string, DiveProgram[]>();
  for (const { playerId, ...loaded } of byName(decodeLoaded(rows))) {
    byPlayer.set(playerId, [...(byPlayer.get(playerId) ?? []), loaded]);
  }
  return byPlayer;
};

const getDetail = async (tx: Tx, caller: Caller, id: string) => {
  const access = await accessOf(tx, caller, id);
  const identity = firstOrNull(
    await tx
      .select({
        id: dive.id,
        name: dive.name,
        scheduledAt: dive.scheduled_at,
        objective: dive.objective,
        briefing: dive.briefing,
        updatedAt: dive.updated_at,
        startedAt: dive.started_at,
        endedAt: dive.ended_at,
        report: dive.report,
        shareToken: dive.share_token,
        creatorId: player.dreadcast_id,
        creatorName: player.name,
      })
      .from(dive)
      .leftJoin(player, eq(player.dreadcast_id, dive.created_by))
      .where(eq(dive.id, id)),
  );
  if (!identity) {
    throw notFound(UNKNOWN_DIVE);
  }
  const { creatorId, creatorName, shareToken, ...rest } = identity;
  const members = await tx
    .select({
      dreadcastId: player.dreadcast_id,
      name: player.name,
      roles: dive_member.roles,
      persona: diver.persona,
      avatarUrl: diver.avatar_url,
      naturalUba: diver.natural_uba,
      equipmentUba: diver.equipment_uba,
    })
    .from(dive_member)
    .innerJoin(player, eq(player.dreadcast_id, dive_member.player_id))
    .leftJoin(diver, eq(diver.player_id, dive_member.player_id))
    .where(eq(dive_member.dive_id, id))
    // In the order they joined: a card stays where it is when it changes.
    .orderBy(asc(dive_member.arrival));
  const programs = await loadedPrograms(tx, id);

  return decodeDetail({
    ...rest,
    isShared: shareToken !== null,
    shareToken: access.manage ? shareToken : null,
    creator: creatorId && { dreadcastId: creatorId, name: creatorName },
    access,
    members: members.map(
      ({ dreadcastId, name, roles, persona, ...figures }) => ({
        dreadcastId,
        name,
        roles,
        diver: persona === null ? null : { persona, ...figures },
        // Kept aside while they are the operator, back if they dive again.
        programs: isOperator(decodeRoles(roles))
          ? []
          : (programs.get(dreadcastId) ?? []),
      }),
    ),
  });
};

/** 422 when the player does not exist. */
const requirePlayer = async (tx: Tx, dreadcastId: string) => {
  const row = firstOrNull(
    await tx
      .select({ specialties: diver.specialties })
      .from(player)
      .leftJoin(diver, eq(diver.player_id, player.dreadcast_id))
      .where(eq(player.dreadcast_id, dreadcastId)),
  );
  if (!row) {
    throw unprocessable('Ce joueur n’existe pas dans DC DeepDive.');
  }
  return decodeRoles(row.specialties ?? []);
};

const join = async (tx: Tx, id: string, dreadcastId: string) => {
  const specialties = await requirePlayer(tx, dreadcastId);
  const team = await tx
    .select({ roles: dive_member.roles })
    .from(dive_member)
    .where(eq(dive_member.dive_id, id));
  const taken = decodeRoles(team.flatMap(({ roles }) => roles));
  await tx
    .insert(dive_member)
    .values({
      dive_id: id,
      player_id: dreadcastId,
      roles: defaultRoles(specialties, taken),
    })
    .onConflictDoNothing();
};

const joinCrew = async (tx: Tx, id: string, crewId: string) => {
  const crew = await tx
    .select({
      player_id: crew_preset_member.player_id,
      roles: crew_preset_member.roles,
    })
    .from(crew_preset_member)
    .where(eq(crew_preset_member.crew_id, crewId))
    .orderBy(asc(crew_preset_member.position));
  // Someone else's crew is hidden: same answer.
  if (crew.length === 0) {
    throw notFound('Équipe type introuvable.');
  }
  // One statement: the crew may change the very place that lets the caller
  // do this.
  await tx
    .insert(dive_member)
    .values(crew.map((member) => ({ dive_id: id, ...member })))
    .onConflictDoUpdate({
      target: [dive_member.dive_id, dive_member.player_id],
      set: { roles: sql`excluded.roles` },
    });
};

const staleDive = (
  message = 'Quelqu’un a modifié cette plongée entre-temps : rechargez la page avant de la corriger.',
) => conflict(message, 'STALE_DIVE');

/** The form was filled from the dive as it still is. */
const isUnchanged = (id: string, updatedAt: string) =>
  and(eq(dive.id, id), sql`${dive.updated_at} = ${updatedAt}::timestamptz`);

const isLoaded = (id: string, dreadcastId: string, programId: string) =>
  and(
    eq(dive_program.dive_id, id),
    eq(dive_program.player_id, dreadcastId),
    eq(dive_program.program_id, programId),
  );

export const makeDiveRepo = (db: Db, caller: Caller): DiveRepo => ({
  list: () =>
    withUser(db, caller, async (tx) => {
      const dives = await tx
        .select({
          id: dive.id,
          name: dive.name,
          scheduledAt: dive.scheduled_at,
          objective: dive.objective,
          startedAt: dive.started_at,
          endedAt: dive.ended_at,
        })
        .from(dive)
        .orderBy(asc(dive.scheduled_at), asc(dive.created_at));
      const members = await tx
        .select({
          diveId: dive_member.dive_id,
          dreadcastId: player.dreadcast_id,
          name: player.name,
          persona: diver.persona,
          roles: dive_member.roles,
        })
        .from(dive_member)
        .innerJoin(player, eq(player.dreadcast_id, dive_member.player_id))
        .leftJoin(diver, eq(diver.player_id, dive_member.player_id))
        .orderBy(asc(dive_member.arrival));
      const byDive = new Map<string, unknown[]>();
      for (const { diveId, ...member } of members) {
        byDive.set(diveId, [...(byDive.get(diveId) ?? []), member]);
      }
      return decodeSummaries(
        dives.map((row) => ({ ...row, members: byDive.get(row.id) ?? [] })),
      );
    }),

  get: (id) => withUser(db, caller, (tx) => getDetail(tx, caller, id)),

  create: (payload) =>
    withUser(db, caller, async (tx) => {
      const id = randomUUID();
      await tx.insert(dive).values({
        id,
        name: payload.name,
        scheduled_at: payload.scheduledAt,
        objective: payload.objective,
        briefing: payload.briefing,
        created_by: caller.dreadcastId,
      });
      await (payload.crewId === null
        ? join(tx, id, caller.dreadcastId)
        : joinCrew(tx, id, payload.crewId));
      return getDetail(tx, caller, id);
    }),

  update: (id, payload) =>
    withUser(db, caller, async (tx) => {
      await requireManager(tx, caller, id);
      const updated = await tx
        .update(dive)
        .set({
          name: payload.name,
          scheduled_at: payload.scheduledAt,
          objective: payload.objective,
          briefing: payload.briefing,
          updated_at: sql`now()`,
          revision: sql`${dive.revision} + 1`,
        })
        .where(isUnchanged(id, payload.updatedAt))
        .returning({ id: dive.id });
      if (updated.length === 0) {
        throw staleDive();
      }
      return getDetail(tx, caller, id);
    }),

  remove: (id) =>
    withUser(db, caller, async (tx) => {
      const access = await accessOf(tx, caller, id);
      if (!access.remove) {
        throw forbidden('Seul son créateur peut supprimer cette plongée.');
      }
      await tx.delete(dive).where(eq(dive.id, id));
    }),

  addMember: (id, dreadcastId) =>
    withUser(db, caller, async (tx) => {
      requireOpen(await requireManager(tx, caller, id));
      await join(tx, id, dreadcastId);
      // Nothing to do while the dive is being prepared.
      await tx.execute(
        sql`SELECT private.join_live(${id}::uuid, ${dreadcastId})`,
      );
      return getDetail(tx, caller, id);
    }),

  setRoles: (id, dreadcastId, roles: ReadonlyArray<DiveRole>) =>
    withUser(db, caller, async (tx) => {
      const phase = await requireManager(tx, caller, id);
      requireOpen(phase);
      const updated = await tx
        .update(dive_member)
        .set({ roles: [...roles] })
        .where(
          and(
            eq(dive_member.dive_id, id),
            eq(dive_member.player_id, dreadcastId),
          ),
        )
        .returning({ id: dive_member.player_id });
      if (updated.length === 0) {
        throw notFound(UNKNOWN_MEMBER);
      }
      if (phase === 'live') {
        await tx.execute(
          sql`SELECT private.log_live_roles(${id}::uuid, ${dreadcastId})`,
        );
      }
      return getDetail(tx, caller, id);
    }),

  removeMember: (id, dreadcastId) =>
    withUser(db, caller, async (tx) => {
      const isLeaving = dreadcastId === caller.dreadcastId;
      requireOpen(
        await (isLeaving ? phaseFor : requireManager)(tx, caller, id),
      );
      const { rows } = await tx.execute(
        sql`SELECT private.lock_live(${id}::uuid) AS live`,
      );
      if (rows[0]?.live && (await rolesOf(tx, id, dreadcastId))) {
        // Before they go: the journal takes their name of the dive.
        await tx.execute(
          sql`SELECT private.log_live(${id}::uuid, 'depart', ${dreadcastId})`,
        );
      }
      await tx
        .delete(dive_member)
        .where(
          and(
            eq(dive_member.dive_id, id),
            eq(dive_member.player_id, dreadcastId),
          ),
        );
    }),

  applyCrew: (id, crewId) =>
    withUser(db, caller, async (tx) => {
      await requireManager(tx, caller, id);
      await requirePreparation(tx, caller, id);
      await joinCrew(tx, id, crewId);
      return getDetail(tx, caller, id);
    }),

  // During the dive too: a forgotten program is still added.
  usablePrograms: (id, dreadcastId) =>
    withUser(db, caller, async (tx) => {
      requireOpen(await phaseFor(tx, caller, id));
      await requireLoader(tx, caller, id, dreadcastId);
      const rows = await tx
        .select({ id: program.id })
        .from(program)
        .where(sql`private.can_use_program(${program.id}, ${dreadcastId})`);
      return rows.map((row) => row.id);
    }),

  load: (id, dreadcastId, programId, location) =>
    withUser(db, caller, async (tx) => {
      await requirePreparation(tx, caller, id);
      await requireLoader(tx, caller, id, dreadcastId);
      const moved = await tx
        .update(dive_program)
        .set({ location })
        .where(isLoaded(id, dreadcastId, programId))
        .returning({ id: dive_program.program_id });
      if (moved.length === 0) {
        await requireUsable(tx, dreadcastId, programId);
        await tx
          .insert(dive_program)
          .values({
            dive_id: id,
            player_id: dreadcastId,
            program_id: programId,
            location,
          })
          .onConflictDoUpdate({
            target: [
              dive_program.dive_id,
              dive_program.player_id,
              dive_program.program_id,
            ],
            set: { location },
          });
      }
      return getDetail(tx, caller, id);
    }),

  unload: (id, dreadcastId, programId) =>
    withUser(db, caller, async (tx) => {
      await requirePreparation(tx, caller, id);
      await requireLoader(tx, caller, id, dreadcastId);
      await tx.delete(dive_program).where(isLoaded(id, dreadcastId, programId));
      return getDetail(tx, caller, id);
    }),

  end: (id) =>
    withUser(db, caller, async (tx) => {
      if ((await requireManager(tx, caller, id)) === 'preparation') {
        throw conflict('Cette plongée n’est pas lancée.', 'DIVE_NOT_STARTED');
      }
      await tx.execute(sql`SELECT private.end_dive(${id}::uuid)`);
      return getDetail(tx, caller, id);
    }),

  reopen: (id) =>
    withUser(db, caller, async (tx) => {
      await requireManager(tx, caller, id);
      await tx.execute(sql`SELECT private.reopen_dive(${id}::uuid)`);
      return getDetail(tx, caller, id);
    }),

  saveReport: (id, payload) =>
    withUser(db, caller, async (tx) => {
      await requireEnded(tx, caller, id);
      const updated = await tx
        .update(dive)
        .set({ report: payload.report, updated_at: sql`now()` })
        .where(isUnchanged(id, payload.updatedAt))
        .returning({ id: dive.id });
      if (updated.length === 0) {
        throw staleDive(
          'Quelqu’un a modifié cette plongée entre-temps : copiez votre texte, puis rechargez la page.',
        );
      }
      return getDetail(tx, caller, id);
    }),

  share: (id) =>
    withUser(db, caller, async (tx) => {
      await requireEnded(tx, caller, id);
      // 192 random bits: the link is the key, it cannot be guessed. Two
      // managers at once get the same one.
      await tx
        .update(dive)
        .set({ share_token: randomBytes(24).toString('base64url') })
        .where(and(eq(dive.id, id), isNull(dive.share_token)));
      return getDetail(tx, caller, id);
    }),

  unshare: (id) =>
    withUser(db, caller, async (tx) => {
      await requireManager(tx, caller, id);
      await tx.update(dive).set({ share_token: null }).where(eq(dive.id, id));
      return getDetail(tx, caller, id);
    }),
});
