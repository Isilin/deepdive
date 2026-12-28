import { z } from '@hono/zod-openapi';

import { DiveOutcomeSchema } from '../dive/dive.schema.js';
import { DiveRoleSchema } from '../diver/diver.schema.js';
import { LIVE_EVENTS, LiveProgram } from '../live/live.schema.js';

/** Someone of the team, as they dived. No player id: a link shows it. */
export const RecordMember = z
  .object({
    /** Their place in the team, from 1. */
    key: z.number(),
    name: z.string(),
    roles: z.array(DiveRoleSchema),
    /** PV left at the end. */
    pv: z.number(),
  })
  .openapi('RecordMember');
export type RecordMember = z.infer<typeof RecordMember>;

export const RecordEvent = z
  .object({
    at: z.string(),
    kind: z.enum(LIVE_EVENTS),
    actorName: z.string(),
    /** Done by the diver it happened to. */
    isOwn: z.boolean(),
    memberKey: z.number().nullable(),
    memberName: z.string().nullable(),
    programName: z.string().nullable(),
    otherProgramName: z.string().nullable(),
    value: z.number().nullable(),
    roles: z.array(DiveRoleSchema).nullable(),
  })
  .openapi('RecordEvent');
export type RecordEvent = z.infer<typeof RecordEvent>;

/** What is left of a closed dive. Never the briefing: the team alone has it. */
export const DiveRecord = z
  .object({
    name: z.string(),
    objective: z.string(),
    /** null: nobody said. */
    outcome: DiveOutcomeSchema.nullable(),
    report: z.string(),
    startedAt: z.string(),
    endedAt: z.string(),
    members: z.array(RecordMember),
    /** The whole journal, in the order it happened. */
    events: z.array(RecordEvent),
  })
  .openapi('DiveRecord');
export type DiveRecord = z.infer<typeof DiveRecord>;

/** The dive under way, as its link shows it: no id, no persona, no briefing. */
export const SharedLive = z
  .object({
    name: z.string(),
    startedAt: z.string(),
    /** Clock of the server. */
    now: z.string(),
    members: z.array(
      RecordMember.extend({
        /** null: no sheet, unknown. */
        storage: z.number().nullable(),
        cpu: z.number().nullable(),
        // A sheet needs an account.
        programs: z.array(LiveProgram.omit({ readable: true })),
      }),
    ),
    /** Latest first, as many as the live screen shows. */
    events: z.array(RecordEvent.extend({ id: z.number() })),
  })
  .openapi('SharedLive');
export type SharedLive = z.infer<typeof SharedLive>;

/** What a link shows. Neither: the dive is not launched yet. */
export const SharedDive = z
  .object({
    /** Goes up with each change, until the dive is closed. */
    revision: z.number(),
    live: SharedLive.nullable(),
    record: DiveRecord.nullable(),
  })
  .openapi('SharedDive');
export type SharedDive = z.infer<typeof SharedDive>;

export const RecordResponse = z.object({ record: DiveRecord });
