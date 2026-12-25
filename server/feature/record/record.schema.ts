import { z } from '@hono/zod-openapi';

import { DiveRoleSchema } from '../diver/diver.schema.js';
import { LIVE_EVENTS } from '../live/live.schema.js';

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
    report: z.string(),
    startedAt: z.string(),
    endedAt: z.string(),
    members: z.array(RecordMember),
    /** The whole journal, in the order it happened. */
    events: z.array(RecordEvent),
  })
  .openapi('DiveRecord');
export type DiveRecord = z.infer<typeof DiveRecord>;

export const RecordResponse = z.object({ record: DiveRecord });
