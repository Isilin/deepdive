import { and, eq } from 'drizzle-orm';
import { z } from 'zod';

import type { Caller, Tx } from '../../db/client.js';
import { decodeRows, firstOrNull } from '../../db/rows.js';
import { dive, dive_member } from '../../db/schema.js';
import { conflict, forbidden, notFound } from '../../platform/http-errors.js';
import { DiveRoleSchema } from '../diver/diver.schema.js';
import { isOperator, managesDive } from './dive.rules.js';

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
      .select({ createdBy: dive.created_by, startedAt: dive.started_at })
      .from(dive)
      .where(eq(dive.id, id)),
  );
  if (!row) {
    throw notFound(UNKNOWN_DIVE);
  }
  const roles = (await rolesOf(tx, id, caller.dreadcastId)) ?? [];
  const isCreator = row.createdBy === caller.dreadcastId;
  return {
    isLive: row.startedAt !== null,
    access: {
      manage: isCreator || managesDive(roles),
      loadAll: isOperator(roles),
      remove: isCreator,
    },
  };
};

/** What the caller is to the dive; 404 when they are not in it. */
export const accessOf = async (tx: Tx, caller: Caller, id: string) =>
  (await readAccess(tx, caller, id)).access;

/** Returns whether the dive is under way. */
export const requireManager = async (tx: Tx, caller: Caller, id: string) => {
  const { access, isLive } = await readAccess(tx, caller, id);
  if (!access.manage) {
    throw forbidden(
      'Seuls le créateur, le chef et l’opérateur organisent cette plongée.',
    );
  }
  return { isLive };
};

/** The team and the loadouts are frozen once the dive has started. */
export const requirePreparation = async (
  tx: Tx,
  caller: Caller,
  id: string,
) => {
  if ((await readAccess(tx, caller, id)).isLive) {
    throw conflict(
      'La plongée est lancée : l’équipe et les chargements ne changent plus.',
      'DIVE_STARTED',
    );
  }
};
