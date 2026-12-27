import { z } from '@hono/zod-openapi';

import { ACTIVE_CPU_MAX, PV_MAX } from '../dive/dive.rules.js';
import { DiveAccess, DiveObserver, DiveProgram } from '../dive/dive.schema.js';
import { DiveRoleSchema } from '../diver/diver.schema.js';

/** A program during the dive, as it was when it was loaded. */
export const LiveProgram = DiveProgram.omit({ usable: true, readable: true })
  .extend({
    /** CPU taken while it runs; null: off. */
    activeCpu: z.number().nullable(),
  })
  .openapi('LiveProgram');
export type LiveProgram = z.infer<typeof LiveProgram>;

export const LiveMember = z
  .object({
    dreadcastId: z.string(),
    /** Name in the game. */
    name: z.string(),
    /**
     * Name in the Matrix, for the diver and the operator: null for the others,
     * and for a player without a sheet.
     */
    persona: z.string().nullable(),
    /** Portrait of the persona, for the same. */
    avatarUrl: z.string().nullable(),
    roles: z.array(DiveRoleSchema),
    pv: z.number(),
    /** null: no sheet, unknown. */
    storage: z.number().nullable(),
    cpu: z.number().nullable(),
    /** Empty for the operator. */
    programs: z.array(LiveProgram),
  })
  .openapi('LiveMember');
export type LiveMember = z.infer<typeof LiveMember>;

export const LIVE_EVENTS = [
  'debut',
  'blessure',
  'soin',
  'active',
  'coupe',
  'echange',
  'poste',
  'fin',
  'reprise',
  // Corrections made during the dive.
  'arrivee',
  'depart',
  'stocke',
  'retrait',
  'heure',
] as const;

/** A line of the journal, with the names of the moment. */
export const LiveEvent = z
  .object({
    id: z.number(),
    at: z.string(),
    kind: z.enum(LIVE_EVENTS),
    actorId: z.string().nullable(),
    actorName: z.string(),
    memberId: z.string().nullable(),
    memberName: z.string().nullable(),
    programName: z.string().nullable(),
    /** The program that left the implant. */
    otherProgramName: z.string().nullable(),
    /** PV left, CPU taken, or minutes the clock gained. */
    value: z.number().nullable(),
    roles: z.array(DiveRoleSchema).nullable(),
  })
  .openapi('LiveEvent');
export type LiveEvent = z.infer<typeof LiveEvent>;

export const LiveDive = z
  .object({
    id: z.string(),
    name: z.string(),
    objective: z.string(),
    briefing: z.string(),
    /** Goes up with each change. */
    revision: z.number(),
    startedAt: z.string(),
    /** Clock of the server: a player's own may be wrong. */
    now: z.string(),
    access: DiveAccess,
    members: z.array(LiveMember),
    observers: z.array(DiveObserver),
    /** Whoever holds the link watches too: the team is told. */
    isShared: z.boolean(),
    /** Latest first, the last EVENTS_SHOWN. */
    events: z.array(LiveEvent),
  })
  .openapi('LiveDive');
export type LiveDive = z.infer<typeof LiveDive>;

/** null: the dive is being prepared, or closed. */
export const LiveResponse = z.object({ live: LiveDive.nullable() });

export const LiveQuery = z.object({
  /** Revision the screen already shows: nothing is sent if it is current. */
  since: z.coerce.number().int().min(0).max(2_147_483_647).optional(),
});
export const PvPayload = z.object({ pv: z.number().int().min(0).max(PV_MAX) });
export const ActivationPayload = z.object({
  /** null: turns the program off. */
  cpu: z.number().int().min(1).max(ACTIVE_CPU_MAX).nullable(),
});
export const SwapPayload = z.object({
  entering: z.uuid(),
  /** null: there is room, nothing leaves the implant. */
  leaving: z.uuid().nullable(),
});
export const StartPayload = z.object({
  startedAt: z.iso.datetime({ offset: true }),
});
