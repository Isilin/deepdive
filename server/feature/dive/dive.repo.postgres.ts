import { and, asc, eq, isNotNull, isNull, sql } from 'drizzle-orm';
import { randomBytes, randomUUID } from 'node:crypto';
import { z } from 'zod';

import { withUser, type Caller, type Db, type Tx } from '../../db/client.js';
import { decodeRows, firstOrNull } from '../../db/rows.js';
import {
  dive,
  dive_invitation,
  dive_member,
  dive_observer,
  dive_program,
  diver,
  diver_profile,
  player,
  program,
} from '../../db/schema.js';
import {
  conflict,
  forbidden,
  notFound,
  unprocessable,
} from '../../platform/http-errors.js';
import { PROFILE_ROLES, type DiveRole } from '../diver/diver.rules.js';
import {
  accessOf,
  decodeRoles,
  diveEnded,
  observersOf,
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
  isLeader,
  isOperator,
  successorsOf,
  type DivePhase,
} from './dive.rules.js';
import { DiveDetail, DiveProgram, DiveSummary } from './dive.schema.js';

const decodeFavorite = decodeRows(z.enum(PROFILE_ROLES));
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
        outcome: dive.outcome,
        report: dive.report,
        shareToken: dive.share_token,
        lateJoin: dive.late_join,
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
      naturalUba: diver.natural_uba,
      equipmentUba: sql<
        number | null
      >`private.equipment_of(${dive_member.dive_id}, ${dive_member.player_id})`,
      // Hidden from the team, but the favorites: accessOf says who is told.
      profileId: diver_profile.id,
      profileName: diver_profile.name,
      isFavorite: diver_profile.favorite,
    })
    .from(dive_member)
    .innerJoin(player, eq(player.dreadcast_id, dive_member.player_id))
    .leftJoin(diver, eq(diver.player_id, dive_member.player_id))
    .leftJoin(diver_profile, eq(diver_profile.id, dive_member.profile_id))
    .where(eq(dive_member.dive_id, id))
    // In the order they joined: a card stays where it is when it changes.
    .orderBy(asc(dive_member.arrival));
  const programs = await loadedPrograms(tx, id);
  // Hidden from the other members.
  const guests = await tx
    .select({
      dreadcastId: player.dreadcast_id,
      name: player.name,
      roles: dive_invitation.roles,
      isObserver: dive_invitation.observer,
      status: sql<string>`CASE
        WHEN ${dive_invitation.declined} THEN 'declined'
        WHEN private.is_invitation_open(${dive_invitation.dive_id}, ${dive_invitation.player_id}) THEN 'pending'
        ELSE 'expired' END`,
    })
    .from(dive_invitation)
    .innerJoin(player, eq(player.dreadcast_id, dive_invitation.player_id))
    .where(eq(dive_invitation.dive_id, id))
    .orderBy(asc(dive_invitation.created_at));

  return decodeDetail({
    ...rest,
    isShared: shareToken !== null,
    shareToken: access.manage ? shareToken : null,
    creator: creatorId && { dreadcastId: creatorId, name: creatorName },
    access,
    guests,
    observers: await observersOf(tx, id),
    members: members.map(
      ({
        dreadcastId,
        name,
        roles,
        naturalUba,
        equipmentUba,
        profileId,
        profileName,
        isFavorite,
      }) => ({
        dreadcastId,
        name,
        roles,
        diver:
          naturalUba === null || equipmentUba === null
            ? null
            : { naturalUba, equipmentUba },
        profile:
          profileId !== null &&
          (dreadcastId === caller.dreadcastId ||
            access.loadAll ||
            caller.role === 'admin')
            ? { id: profileId, name: profileName, isFavorite }
            : null,
        // Kept aside while they are the operator, back if they dive again.
        programs: isOperator(decodeRoles(roles))
          ? []
          : (programs.get(dreadcastId) ?? []),
      }),
    ),
  });
};

/** Post of their favorite profile; 422 when the player does not exist. */
const requirePlayer = async (tx: Tx, dreadcastId: string) => {
  const row = firstOrNull(
    await tx
      .select({ role: diver_profile.role })
      .from(player)
      .leftJoin(
        diver_profile,
        and(
          eq(diver_profile.player_id, player.dreadcast_id),
          diver_profile.favorite,
        ),
      )
      .where(eq(player.dreadcast_id, dreadcastId)),
  );
  if (!row) {
    throw unprocessable('Ce joueur n’existe pas dans DC DeepDive.');
  }
  return row.role === null ? null : decodeFavorite(row.role);
};

/** The caller joins, and whoever trusts them; anyone else is invited. */
const invite = async (tx: Tx, id: string, dreadcastId: string) => {
  const favorite = await requirePlayer(tx, dreadcastId);
  // One at a time: two newcomers may both be used to operate.
  await tx
    .select({ id: dive.id })
    .from(dive)
    .where(eq(dive.id, id))
    .for('update');
  const team = await tx
    .select({ roles: dive_member.roles })
    .from(dive_member)
    .where(eq(dive_member.dive_id, id));
  const taken = decodeRoles(team.flatMap(({ roles }) => roles));
  const roles = defaultRoles(favorite, taken);
  await tx.execute(
    sql`SELECT private.invite_to_dive(${id}::uuid, ${dreadcastId}, ${sql.param(roles)}::text[])`,
  );
};

const joinCrew = async (tx: Tx, id: string, crewId: string) => {
  const { rows } = await tx.execute(
    sql`SELECT private.join_crew(${id}::uuid, ${crewId}::uuid) AS joined`,
  );
  // Someone else's crew is hidden: same answer.
  if (!rows[0]?.joined) {
    throw notFound('Équipe introuvable.');
  }
};

const joinFormerTeam = async (tx: Tx, id: string, sourceId: string) => {
  const { rows } = await tx.execute(
    sql`SELECT private.join_former_team(${id}::uuid, ${sourceId}::uuid) AS joined`,
  );
  // One they do not run: same answer as one they do not see.
  if (!rows[0]?.joined) {
    throw notFound(UNKNOWN_DIVE);
  }
};

/**
 * Gives a member their places. Someone else takes the lead they give up, as
 * long as there is someone.
 */
const givePlaces = async (
  tx: Tx,
  id: string,
  dreadcastId: string,
  roles: ReadonlyArray<DiveRole>,
  successor: string | undefined,
) => {
  const team = (
    await tx
      .select({ dreadcastId: dive_member.player_id, roles: dive_member.roles })
      .from(dive_member)
      .where(eq(dive_member.dive_id, id))
  ).map((member) => ({ ...member, roles: decodeRoles(member.roles) }));
  const current = team.find((member) => member.dreadcastId === dreadcastId);
  if (!current) {
    throw notFound(UNKNOWN_MEMBER);
  }
  const givesUp = isLeader(current.roles) && !isLeader(roles);
  const successors = givesUp ? successorsOf(team, dreadcastId) : [];
  if (
    successors.length > 0 &&
    !successors.some((member) => member.dreadcastId === successor)
  ) {
    throw unprocessable(
      'Choisissez qui devient chef de plongée dans l’équipe.',
      'LEADER_NEEDED',
    );
  }
  await tx.execute(
    sql`SELECT private.give_places(${id}::uuid, ${dreadcastId}, ${sql.param([...roles])}::text[], ${successors.length > 0 ? (successor ?? null) : null})`,
  );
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
          outcome: dive.outcome,
          isOwn: sql<boolean>`private.is_in_dive(${dive.id}) OR private.is_observer(${dive.id})`,
          isObserved: sql<boolean>`private.is_observer(${dive.id})`,
          isCreator: sql<boolean>`${dive.created_by} IS NOT DISTINCT FROM ${caller.dreadcastId}`,
        })
        .from(dive)
        .orderBy(asc(dive.scheduled_at), asc(dive.created_at));
      const members = await tx
        .select({
          diveId: dive_member.dive_id,
          dreadcastId: player.dreadcast_id,
          name: player.name,
          roles: dive_member.roles,
        })
        .from(dive_member)
        .innerJoin(player, eq(player.dreadcast_id, dive_member.player_id))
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
      if (payload.sourceId) {
        await joinFormerTeam(tx, id, payload.sourceId);
      } else if (payload.crewId !== null) {
        await joinCrew(tx, id, payload.crewId);
      } else {
        await invite(tx, id, caller.dreadcastId);
      }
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
      await invite(tx, id, dreadcastId);
      return getDetail(tx, caller, id);
    }),

  cancelInvitation: (id, dreadcastId) =>
    withUser(db, caller, async (tx) => {
      await requireManager(tx, caller, id);
      await tx
        .delete(dive_invitation)
        .where(
          and(
            eq(dive_invitation.dive_id, id),
            eq(dive_invitation.player_id, dreadcastId),
          ),
        );
      return getDetail(tx, caller, id);
    }),

  addObserver: (id, dreadcastId) =>
    withUser(db, caller, async (tx) => {
      requireOpen(await requireManager(tx, caller, id));
      await requirePlayer(tx, dreadcastId);
      const { rows } = await tx.execute(
        sql`SELECT private.invite_observer(${id}::uuid, ${dreadcastId}) AS asked`,
      );
      if (!rows[0]?.asked) {
        throw unprocessable('Ce joueur est déjà dans la plongée.');
      }
      return getDetail(tx, caller, id);
    }),

  removeObserver: (id, dreadcastId) =>
    withUser(db, caller, async (tx) => {
      if (dreadcastId === caller.dreadcastId) {
        await accessOf(tx, caller, id);
      } else {
        await requireManager(tx, caller, id);
      }
      await tx
        .delete(dive_observer)
        .where(
          and(
            eq(dive_observer.dive_id, id),
            eq(dive_observer.player_id, dreadcastId),
          ),
        );
    }),

  setLateJoin: (id, lateJoin) =>
    withUser(db, caller, async (tx) => {
      requireOpen(await requireManager(tx, caller, id));
      await tx.update(dive).set({ late_join: lateJoin }).where(eq(dive.id, id));
      return getDetail(tx, caller, id);
    }),

  setRoles: (id, dreadcastId, roles, successor) =>
    withUser(db, caller, async (tx) => {
      requireOpen(await requireManager(tx, caller, id));
      await givePlaces(tx, id, dreadcastId, roles, successor);
      return getDetail(tx, caller, id);
    }),

  removeMember: (id, dreadcastId, successor) =>
    withUser(db, caller, async (tx) => {
      const isLeaving = dreadcastId === caller.dreadcastId;
      requireOpen(
        await (isLeaving ? phaseFor : requireManager)(tx, caller, id),
      );
      const { rows } = await tx.execute(
        sql`SELECT private.lock_live(${id}::uuid) AS live`,
      );
      const roles = await rolesOf(tx, id, dreadcastId);
      if (roles && isLeader(roles)) {
        await givePlaces(
          tx,
          id,
          dreadcastId,
          roles.filter((role) => role !== 'chef'),
          successor,
        );
      }
      if (rows[0]?.live && roles) {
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

  applyProfile: (id, dreadcastId, profileId) =>
    withUser(db, caller, async (tx) => {
      await requirePreparation(tx, caller, id);
      await requireLoader(tx, caller, id, dreadcastId);
      const { rows } = await tx.execute(
        sql`SELECT private.apply_profile(${id}::uuid, ${dreadcastId}, ${profileId}::uuid) AS applied`,
      );
      if (!rows[0]?.applied) {
        throw notFound('Ce profil n’existe plus.');
      }
      return getDetail(tx, caller, id);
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

  end: (id, outcome) =>
    withUser(db, caller, async (tx) => {
      if ((await requireManager(tx, caller, id)) === 'preparation') {
        throw conflict('Cette plongée n’est pas lancée.', 'DIVE_NOT_STARTED');
      }
      await tx.execute(
        sql`SELECT private.end_dive(${id}::uuid, ${outcome ?? null}::text)`,
      );
      return getDetail(tx, caller, id);
    }),

  reopen: (id) =>
    withUser(db, caller, async (tx) => {
      await requireManager(tx, caller, id);
      await tx.execute(sql`SELECT private.reopen_dive(${id}::uuid)`);
      return getDetail(tx, caller, id);
    }),

  setOutcome: (id, outcome) =>
    withUser(db, caller, async (tx) => {
      await requireEnded(tx, caller, id);
      // Not a change of the texts: whoever writes the report may go on.
      await tx
        .update(dive)
        .set({ outcome })
        .where(and(eq(dive.id, id), isNotNull(dive.ended_at)));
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
      await requireManager(tx, caller, id);
      // 192 random bits: the link is the key, it cannot be guessed. Two
      // managers at once get the same one.
      await tx
        .update(dive)
        .set({
          share_token: randomBytes(24).toString('base64url'),
          revision: sql`${dive.revision} + 1`,
        })
        .where(and(eq(dive.id, id), isNull(dive.share_token)));
      return getDetail(tx, caller, id);
    }),

  unshare: (id) =>
    withUser(db, caller, async (tx) => {
      await requireManager(tx, caller, id);
      await tx
        .update(dive)
        .set({ share_token: null, revision: sql`${dive.revision} + 1` })
        .where(and(eq(dive.id, id), isNotNull(dive.share_token)));
      return getDetail(tx, caller, id);
    }),
});
