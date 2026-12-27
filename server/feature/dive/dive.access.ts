import { and, asc, eq, sql } from 'drizzle-orm';
import { z } from 'zod';

import type { Caller, Tx } from '../../db/client.js';
import { decodeRows, firstOrNull } from '../../db/rows.js';
import {
  dive,
  dive_member,
  dive_observer,
  player,
  program,
} from '../../db/schema.js';
import {
  conflict,
  forbidden,
  notFound,
  unprocessable,
} from '../../platform/http-errors.js';
import { DiveRoleSchema } from '../diver/diver.schema.js';
import { isOperator, managesDive, phaseOf } from './dive.rules.js';

export const UNKNOWN_DIVE = 'Plongée introuvable.';
export const UNKNOWN_MEMBER = 'Ce joueur ne fait plus partie de la plongée.';

export const decodeRoles = decodeRows(z.array(DiveRoleSchema));

export const rolesOf = async (tx: Tx, id: string, dreadcastId: string) => {
  const member = firstOrNull(
    await tx
      .select({ roles: dive_member.roles })
      .from(dive_member)
      .where(
        and(
          eq(dive_member.dive_id, id),
          eq(dive_member.player_id, dreadcastId),
        ),
      ),
  );
  return member && decodeRoles(member.roles);
};

const readAccess = async (tx: Tx, caller: Caller, id: string) => {
  const row = firstOrNull(
    await tx
      .select({
        createdBy: dive.created_by,
        startedAt: dive.started_at,
        endedAt: dive.ended_at,
        observes: sql<boolean>`private.is_observer(${dive.id})`,
      })
      .from(dive)
      .where(eq(dive.id, id)),
  );
  if (!row) {
    throw notFound(UNKNOWN_DIVE);
  }
  const roles = (await rolesOf(tx, id, caller.dreadcastId)) ?? [];
  const isCreator = row.createdBy === caller.dreadcastId;
  return {
    phase: phaseOf(row),
    access: {
      manage: isCreator || managesDive(roles),
      loadAll: isOperator(roles),
      remove: isCreator,
      observe: row.observes,
    },
  };
};

/** Who watches the dive, in the order they came. */
export const observersOf = (tx: Tx, id: string) =>
  tx
    .select({ dreadcastId: player.dreadcast_id, name: player.name })
    .from(dive_observer)
    .innerJoin(player, eq(player.dreadcast_id, dive_observer.player_id))
    .where(eq(dive_observer.dive_id, id))
    .orderBy(asc(dive_observer.created_at));

/** What the caller is to the dive; 404 when they may not read it. */
export const accessOf = async (tx: Tx, caller: Caller, id: string) =>
  (await readAccess(tx, caller, id)).access;

/** Where the dive stands; 404 when the caller is not in it. */
export const phaseFor = async (tx: Tx, caller: Caller, id: string) =>
  (await readAccess(tx, caller, id)).phase;

/** Returns where the dive stands. */
export const requireManager = async (tx: Tx, caller: Caller, id: string) => {
  const { access, phase } = await readAccess(tx, caller, id);
  if (!access.manage) {
    throw forbidden(
      'Seuls le créateur, le chef et l’opérateur organisent cette plongée.',
    );
  }
  return phase;
};

/** The preparation is over once the dive has started: see LiveRepo. */
export const requirePreparation = async (
  tx: Tx,
  caller: Caller,
  id: string,
) => {
  if ((await phaseFor(tx, caller, id)) !== 'preparation') {
    throw conflict(
      'La plongée est lancée : corrigez les chargements depuis l’écran de plongée.',
      'DIVE_STARTED',
    );
  }
};

/** The caller sees the program, and the diver may take it along. */
export const requireUsable = async (
  tx: Tx,
  dreadcastId: string,
  programId: string,
) => {
  const target = firstOrNull(
    await tx
      .select({
        usable: sql<boolean>`private.can_use_program(${program.id}, ${dreadcastId})`,
      })
      .from(program)
      .where(eq(program.id, programId)),
  );
  if (!target) {
    throw notFound('Programme introuvable.');
  }
  if (!target.usable) {
    throw unprocessable('Ce plongeur n’a pas accès à ce programme.');
  }
};

export const diveEnded = () =>
  conflict('Cette plongée est clôturée : elle ne change plus.', 'DIVE_ENDED');

/** The report comes once the dive is closed. */
export const requireEnded = async (tx: Tx, caller: Caller, id: string) => {
  if ((await requireManager(tx, caller, id)) !== 'ended') {
    throw conflict('Clôturez d’abord cette plongée.', 'DIVE_NOT_ENDED');
  }
};
